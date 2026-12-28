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
  page = await context.newPage(); page.on('pageerror', e => R.pageErrors.push(e.stack || e.message));
  await page.goto(origin); await page.waitForFunction(() => window.__app?.ui?.toolButtons?.length);
  await page.evaluate(async () => {
    const { backend } = await import('./js/backend.js'), { Doc } = await import('./js/model.js');
    window.backend = backend; window.Doc = Doc; window.outputs = []; window.asks = [];
    window.makeFile = (name, el) => { const d = new Doc(); d.addAtom(0, 0, { el }); d.addText(0, 30, 'document ' + name); return { Path: 'C:\\RepairFixtures\\' + name + '.chemdoc', Name: name + '.chemdoc', Text: JSON.stringify(d.toJSON()) }; };
    window.fileA = makeFile('A', 'C'); window.fileB = makeFile('B', 'O'); window.fileC = makeFile('C', 'N');
    backend.readFile = async p => p.includes('B.chemdoc') ? fileB : p.includes('C.chemdoc') ? fileC : fileA;
    backend.openFile = async () => fileB;
    backend.openFiles = async () => [await backend.openFile()];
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
// Keep the original A, B, C documents and delayed bridge inputs. Opening a
// file creates a tab now. Check the destination AND revisit the source tab.
async function revisitSource({ blank = false } = {}) {
  const next = await state();
  assert.equal(next.editing, false);
  assert.equal(next.dirty, false);
  assert.equal(next.asks.length, 0);
  if (blank) { assert.equal(next.atoms.length, 0); assert.equal(next.texts.length, 0); }
  else { assert.equal(next.filePath, filePath('B')); assert.equal(next.atoms[0].el, 'O'); }
  const switched = await page.evaluate(() => {
    const tabs = __app.tabs, a = tabs.find(fileA.Path);
    return tabs.items.length === 2 && !!a && a !== tabs.active && tabs.activate(a);
  });
  assert(switched);
  const source = await state();
  assert.equal(source.filePath, filePath('A')); assert.equal(source.atoms[0].el, 'C');
  return source;
}

(async () => {
  server = http.createServer((req, res) => {
    const p = path.resolve(dist, decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html');
    if (!p.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(p, (e, bytes) => { res.writeHead(e ? 404 : 200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[path.extname(p)] || 'application/octet-stream' }); res.end(e ? 'missing' : bytes); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); origin = 'http://127.0.0.1:' + server.address().port;
  browser = await playwright.chromium.launch({ executablePath: process.env.OPENDRAW_EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, chromiumSandbox: true });

  await test('SAVE-28-01', 'toolbar-save-commits-active-caption-before-serialization', async () => {
    await typeCaption('LATEST'); await page.getByTitle('保存 (Ctrl+S)', { exact: true }).click(); await page.waitForTimeout(20);
    const r = await state(); assert.equal(r.outputs[0].data.texts[0].text, 'LATEST'); assert.equal(r.editing, false); assert.equal(r.dirty, false); return r;
  });
  for (const method of ['newDoc', 'open', 'openRecent']) await test('SAVE-28-01', method + '-commits-and-preserves-source-until-close', async () => {
    await typeCaption('UNSAVED');
    await page.evaluate(async method => { __app.ui.askSave = async name => { asks.push(name); return 'cancel'; }; await __app[method](fileB.Path); }, method);
    const a = await revisitSource({blank: method === 'newDoc'});
    assert.equal(a.texts[0].text, 'UNSAVED'); assert(a.dirty);
    assert.equal(await page.evaluate(() => __app.tabs.close()), false);
    const r = await state(); assert.equal(r.asks.length, 1); assert.equal(r.texts[0].text, 'UNSAVED'); assert.equal(r.fileName, 'A'); assert.equal(r.dirty, true); return r;
  });
  await test('SAVE-28-01', 'save-then-new-has-no-stale-editor-or-loss', async () => {
    await typeCaption('LATEST'); await page.getByTitle('保存 (Ctrl+S)', { exact: true }).click(); await page.waitForTimeout(20);
    await page.evaluate(async () => { __app.ui.askSave = async () => { asks.push('unexpected'); return 'cancel'; }; await __app.newDoc(); });
    const r = await state(); assert.equal(r.outputs[0].data.texts[0].text, 'LATEST'); assert.equal(r.atoms.length, 0); assert.equal(r.editing, false); assert.equal(r.asks.length, 0); return r;
  });
  await test('SAVE-28-01', 'save-as-commits-caption', async () => {
    await typeCaption('AS COPY'); await page.evaluate(() => __app.saveAs()); const r = await state(); assert.equal(r.outputs[0].data.texts[0].text, 'AS COPY'); return r;
  });
  await test('SAVE-28-01', 'separate-copy-commits-without-clearing-dirty', async () => {
    await typeCaption('COPY'); await page.evaluate(() => __app.saveCopyAs()); const r = await state(); assert.equal(r.outputs[0].data.texts[0].text, 'COPY'); assert.equal(r.dirty, true); assert.equal(r.fileName, 'A'); return r;
  });
  await test('UI-28-01', 'Escape-keeps-original-auto-name-and-gen', async () => {
    await page.evaluate(() => { const t = [...__app.doc.texts.values()][0]; t.gen = { lang: 'en', atoms: [...__app.doc.atoms.keys()], src: { key: '0123456789abcdef' }, ver: 7 }; window.genBefore = JSON.stringify(t.gen); });
    await typeCaption('EDITED'); await page.keyboard.press('Escape');
    const r = await state(); assert.equal(r.texts[0].text, 'document A'); assert.deepEqual(r.texts[0].gen, { lang: 'en', atoms: [1], src: { key: '0123456789abcdef' }, ver: 7 }); assert.equal(r.dirty, false); return r;
  });
  await test('UI-28-01', 'Escape-empty-edit-does-not-delete-caption', async () => {
    await typeCaption(''); await page.keyboard.press('Escape'); const r = await state(); assert.equal(r.texts.length, 1); assert.equal(r.texts[0].text, 'document A'); assert.equal(r.dirty, false); return r;
  });
  await test('UI-28-01', 'Enter-inserts-newline-CtrlEnter-commits-and-undo-restores-gen', async () => {
    await page.evaluate(() => { [...__app.doc.texts.values()][0].gen = { lang: 'en', atoms: [...__app.doc.atoms.keys()], src: { key: '0123456789abcdef' }, ver: 7 }; });
    await typeCaption('FIRST'); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.keyboard.type('SECOND');
    assert.equal(await page.locator('#canvasWrap textarea').inputValue(), 'FIRST\nSECOND'); assert.equal((await state()).texts[0].text, 'document A');
    await page.keyboard.press('Control+Enter'); let r = await state(); assert.equal(r.texts[0].text, 'FIRST\nSECOND'); assert.equal(r.texts[0].gen, undefined); assert.equal(r.dirty, true);
    await page.evaluate(() => __app.history.undo()); r = await state(); assert.equal(r.texts[0].text, 'document A'); assert.deepEqual(r.texts[0].gen, { lang: 'en', atoms: [1], src: { key: '0123456789abcdef' }, ver: 7 }); return r;
  });
  await test('UI-43-01', 'manual-edit-cancels-only-its-own-queued-name-link', async () => {
    await page.evaluate(async()=>{
      await (await import('./js/rdkit.js')).loadRDKit();
      const {nameSrc}=await import('./js/identity.js');
      const d=__app.doc, atoms=[...d.atoms.keys()];
      const gen=()=>({lang:'en',atoms,ver:19,src:nameSrc(d,atoms)});
      const first=[...d.texts.values()][0];
      first.gen=gen();
      d.addText(100,80,'methane',{gen:gen()});
    });
    await typeCaption('MANUAL');
    await page.evaluate(()=>{
      const app=__app;
      for(const t of app.doc.texts.values()) {delete t.gen.src.smi;delete t.gen.src.rd;}
      app.backfillIdentity();
      app.editor.finishEditing(true);
    });
    await page.waitForFunction(()=>[...__app.doc.texts.values()][1]?.gen?.src?.smi==='C',null,{timeout:4500});
    const r=await state();
    assert.equal(r.texts[0].text,'MANUAL');
    assert.equal(r.texts[0].gen,undefined);
    assert.equal(r.texts[1].gen.src.smi,'C');
    return r;
  });
  await test('UI-28-01', 'Escape-new-text-rolls-back-insertion', async () => {
    await page.evaluate(() => { const ed = __app.editor; ed.begin(); const t = __app.doc.addText(50, 50, ''); __app.history.pending.newText = t.id; ed.editText(t.id, true); });
    await page.locator('#canvasWrap textarea').fill('NEW'); await page.keyboard.press('Escape'); const r = await state(); assert.equal(r.texts.length, 1); assert.equal(r.texts[0].text, 'document A'); assert.equal(r.dirty, false); return r;
  });
  await test('FILE-28-01', 'save-receipt-cannot-rebind-replacement-document', async () => {
    await page.evaluate(() => { backend.saveFile = p => { outputs.push({ kind: 'pending', path: p.path, data: JSON.parse(p.data) }); return new Promise(r => window.releaseSave = r); }; window.runSave = __app.save(); });
    await page.waitForFunction(() => !!window.releaseSave);
    await page.evaluate(() => { window.runB = __app.openRecent(fileB.Path); });
    assert.equal((await state()).fileName, 'A'); // reads wait for the pending save
    await page.evaluate(async () => { releaseSave(fileA.Path); await runSave; await runB; });
    let r = await state(); assert.equal(r.fileName, 'B'); assert.equal(r.filePath, 'C:\\RepairFixtures\\B.chemdoc'); assert.equal(r.atoms[0].el, 'O');
    await page.evaluate(async () => { backend.saveFile = async p => { outputs.push({ kind: 'next', path: p.path, data: JSON.parse(p.data) }); return p.path; }; __app.recordEdit(() => __app.doc.addAtom(24, 0, { el: 'N' })); await __app.save(); });
    r = await state(); assert.equal(r.outputs.at(-1).path, 'C:\\RepairFixtures\\B.chemdoc'); return r;
  });
  await test('FILE-28-01', 'edit-during-save-stays-dirty-but-saveas-path-belongs-to-source', async () => {
    await page.evaluate(() => { backend.saveFile = p => { outputs.push({ kind: 'pending', data: JSON.parse(p.data) }); return new Promise(r => window.releaseSave = r); }; window.runSave = __app.saveAs(); __app.recordEdit(() => __app.doc.addAtom(24, 0, { el: 'N' })); });
    await page.evaluate(async () => { releaseSave('C:\\RepairFixtures\\NEW.chemdoc'); await runSave; }); const r = await state(); assert.equal(r.dirty, true); assert.equal(r.fileName, 'NEW'); assert.equal(r.outputs[0].data.atoms.length, 1); assert.equal(r.atoms.length, 2); return r;
  });
  await test('FILE-28-01', 'typed-during-save-is-not-cleared-by-receipt', async () => {
    await page.evaluate(() => { backend.saveFile = () => new Promise(r => window.releaseSave = r); window.runSave = __app.save(); });
    await typeCaption('LATER TYPING'); await page.evaluate(async () => { releaseSave(fileA.Path); await runSave; }); const r = await state(); assert.equal(r.dirty, true); assert.equal(r.texts[0].text, 'LATER TYPING'); return r;
  });
  await test('FILE-28-01', 'older-saveas-receipt-cannot-rename-newer-saveas', async () => {
    // Deliberately bypass only the frontend send queue to fault-inject
    // out-of-order callbacks and exercise the independent receipt guard.
    await page.evaluate(() => { window.releases = []; __app.queueFileSave = p => backend.saveFile(p); backend.saveFile = () => new Promise(r => releases.push(r)); window.s1 = __app.saveAs(); window.s2 = __app.saveAs(); });
    await page.evaluate(async () => { releases[1]('C:\\RepairFixtures\\NEWER.chemdoc'); await s2; releases[0]('C:\\RepairFixtures\\OLDER.chemdoc'); await s1; });
    const r = await state(); assert.equal(r.fileName, 'NEWER'); return r;
  });
  for (const method of ['openRecent', 'open', 'openPaths', 'importFile']) await test('FILE-28-01', method + '-late-read-does-not-discard-new-edit', async () => {
    await page.evaluate(method => { backend.readFile = backend.openFile = () => new Promise(r => window.releaseRead = r); window.runRead = __app[method](method === 'openPaths' ? [fileB.Path] : fileB.Path); }, method);
    await page.waitForFunction(() => !!window.releaseRead); await page.keyboard.press('ArrowRight');
    await page.evaluate(async () => { releaseRead(fileB); await runRead; });
    const r = method === 'importFile' ? await state() : await revisitSource();
    assert.equal(r.atoms[0].el, 'C'); assert.equal(r.atoms[0].x, 1); assert.equal(r.dirty, true); assert.equal(r.fileName, 'A'); return r;
  });
  await test('FILE-28-01', 'late-read-sees-uncommitted-typing', async () => {
    await page.evaluate(() => { backend.readFile = () => new Promise(r => window.releaseRead = r); window.runRead = __app.openRecent(fileB.Path); }); await page.waitForFunction(() => !!window.releaseRead);
    await typeCaption('LATER TYPING'); await page.evaluate(async () => { releaseRead(fileB); await runRead; }); const r = await revisitSource(); assert.equal(r.fileName, 'A'); assert.equal(r.texts[0].text, 'LATER TYPING'); assert.equal(r.dirty, true); return r;
  });
  await test('FILE-28-01', 'late-read-does-not-replace-document-under-unmoved-pointer-gesture', async () => {
    await page.evaluate(() => { backend.readFile = () => new Promise(r => window.releaseRead = r); window.runRead = __app.openRecent(fileB.Path); __app.editor.setTool({ kind: 'select' }); });
    await page.waitForFunction(() => !!window.releaseRead);
    const p = await page.evaluate(() => { const ed = __app.editor, pos = ed.toScreen([...__app.doc.atoms.values()][0]), box = ed.svg.getBoundingClientRect(); return { x: box.left + pos.x, y: box.top + pos.y }; });
    await page.mouse.move(p.x, p.y); await page.mouse.down();
    const pending = await page.evaluate(() => ({ kind: __app.editor.drag?.kind, version: __app.doc.version, seq: __app.editSeq })); assert(pending.kind, 'a real pointer gesture must be in progress');
    await page.evaluate(async () => { releaseRead(fileB); await runRead; }); await page.mouse.up();
    assert.equal(await page.evaluate(() => !!__app.editor.drag), false);
    const r = await revisitSource(); assert.equal(r.fileName, 'A'); assert.equal(r.atoms[0].x, 0); assert.equal(r.dirty, false); return { pending, fileName: r.fileName };
  });
  await test('FILE-28-01', 'ordered-reads-keep-both-files-and-activate-the-last-request', async () => {
    await page.evaluate(() => { window.releaseReads = {}; backend.readFile = p => new Promise(r => releaseReads[p] = r); window.r1 = __app.openRecent(fileB.Path); window.r2 = __app.openRecent(fileC.Path); });
    await page.waitForFunction(() => !!releaseReads[fileB.Path]);
    assert.equal(await page.evaluate(() => !!releaseReads[fileC.Path]), false);
    await page.evaluate(async () => { releaseReads[fileB.Path](fileB); await r1; });
    assert.equal((await state()).fileName, 'B');
    await page.waitForFunction(() => !!releaseReads[fileC.Path]);
    await page.evaluate(async () => { releaseReads[fileC.Path](fileC); await r2; });
    assert.deepEqual(await page.evaluate(() => __app.tabs.items.map(t => t.fileName)), ['A','B','C']);
    const r = await state(); assert.equal(r.fileName, 'C'); assert.equal(r.atoms[0].el, 'N'); return r;
  });
  await test('FILE-28-01', 'save-failure-keeps-path-and-dirty', async () => {
    await typeCaption('UNSAVED'); await page.evaluate(async () => { backend.saveFile = async () => { throw new Error('controlled'); }; await __app.save(); }); const r = await state(); assert.equal(r.fileName, 'A'); assert.equal(r.filePath, filePath('A')); assert.equal(r.dirty, true); return r;
  });
  for (const method of ['openRecent', 'open', 'openPaths', 'importFile']) await test('FILE-28-01', method + '-unchanged-read-control', async () => {
    await page.evaluate(method => __app[method](method === 'openPaths' ? [fileB.Path] : fileB.Path), method); const r = await state();
    if (method === 'importFile') { assert.equal(r.fileName, 'A'); assert.equal(r.atoms.length, 2); assert.equal(r.dirty, true); }
    else { assert.equal(r.fileName, 'B'); assert.equal(r.atoms[0].el, 'O'); assert.equal(r.dirty, false); }
    return r;
  });
  for (const change of ['document', 'edit', 'selection', 'typing']) await test('CLIP-28-01', 'late-ole-status-' + change + '-cannot-copy-another-state', async () => {
    await page.evaluate(() => { backend.oleStatus = () => new Promise(r => window.releaseStatus = r); window.runCopy = __app.copyOle(); });
    if (change === 'document') await page.evaluate(() => __app.openRecent(fileB.Path));
    else if (change === 'edit') await page.evaluate(() => __app.recordEdit(() => __app.doc.addAtom(24, 0, { el: 'N' })));
    else if (change === 'selection') await page.evaluate(() => __app.editor.clearSelection());
    else await typeCaption('LATE');
    await page.evaluate(async () => { releaseStatus({ Supported: true, Registered: true, Current: true }); await runCopy; }); const r = await state(); assert.equal(r.outputs.filter(x => x.kind === 'ole').length, 0); return r;
  });
  for (const pause of ['question', 'registration']) await test('CLIP-28-01', 'late-' + pause + '-cannot-copy-replacement-doc', async () => {
    await page.evaluate(pause => { backend.oleStatus = async () => ({ Supported: true, Registered: false }); if (pause === 'question') __app.ui.askOleRegister = () => new Promise(r => window.releaseStep = r); else { __app.ui.askOleRegister = async () => 'register'; backend.oleRegister = () => new Promise(r => window.releaseStep = r); } window.runCopy = __app.copyOle(); }, pause);
    await page.waitForFunction(() => !!window.releaseStep); await page.evaluate(() => __app.openRecent(fileB.Path));
    await page.evaluate(async pause => { releaseStep(pause === 'question' ? 'register' : undefined); await runCopy; }, pause); const r = await state(); assert.equal(r.outputs.filter(x => x.kind === 'ole').length, 0); return r;
  });
  await test('SAVE-28-02', 'frontend-queue-keeps-issued-payloads-and-send-order', async () => {
    await page.evaluate(() => { window.releases = []; backend.saveFile = p => { outputs.push({ kind: 'queued-save', data: JSON.parse(p.data) }); return new Promise(r => releases.push(r)); }; window.s1 = __app.save(); __app.recordEdit(() => __app.doc.addAtom(24, 0, { el: 'N' })); window.s2 = __app.save(); });
    await page.waitForFunction(() => releases.length === 1); assert.equal((await state()).outputs.length, 1);
    await page.evaluate(() => releases[0](fileA.Path)); await page.waitForFunction(() => releases.length === 2); let r = await state(); assert.equal(r.dirty, true); assert.equal(r.outputs[0].data.atoms.length, 1); assert.equal(r.outputs[1].data.atoms.length, 2);
    await page.evaluate(async () => { releases[1](fileA.Path); await Promise.all([s1, s2]); }); r = await state(); assert.equal(r.dirty, false); return r;
  });
  await test('FILE-28-01', 'close-save-prompt-then-late-edit-does-not-discard', async () => {
    await page.evaluate(() => { __app.recordEdit(() => __app.doc.addAtom(24, 0, { el: 'N' })); __app.ui.askSave = async () => 'save'; backend.saveFile = () => new Promise(r => window.releaseSave = r); window.runClose = __app.tabs.close(); });
    await page.waitForFunction(() => !!window.releaseSave); await page.evaluate(() => __app.recordEdit(() => __app.doc.addAtom(48, 0, { el: 'F' })));
    assert.equal(await page.evaluate(async () => { releaseSave(fileA.Path); return runClose; }), false); const r = await state(); assert.equal(r.fileName, 'A'); assert.equal(r.atoms.length, 3); assert.equal(r.dirty, true); return r;
  });
  await test('SAVE-28-01', 'close-save-dialog-cancel-retains-latest-caption', async () => {
    await typeCaption('KEPT'); assert.equal(await page.evaluate(async () => { __app.ui.askSave = async () => 'save'; backend.saveFile = async () => ''; return __app.tabs.close(); }), false); const r = await state(); assert.equal(r.fileName, 'A'); assert.equal(r.texts[0].text, 'KEPT'); assert.equal(r.dirty, true); return r;
  });
  await test('FILE-28-01', 'close-discard-answer-cannot-approve-later-edit', async () => {
    await page.evaluate(() => { __app.recordEdit(() => __app.doc.addAtom(24, 0, { el: 'N' })); backend.forceQuit = () => outputs.push({ kind: 'quit' }); backend.ackClose = () => {}; __app.keepDiscarded = async () => {}; __app.ui.askSave = () => new Promise(r => window.releaseQuestion = r); window.runClose = __app.requestClose(); });
    await page.waitForFunction(() => !!window.releaseQuestion); await page.evaluate(() => __app.recordEdit(() => __app.doc.addAtom(48, 0, { el: 'F' })));
    await page.evaluate(async () => { releaseQuestion('discard'); await runClose; }); const r = await state(); assert.equal(r.outputs.filter(x => x.kind === 'quit').length, 0); assert.equal(r.atoms.length, 3); assert.equal(r.dirty, true); return r;
  });
  await test('SAVE-28-01', 'SVG-export-commits-active-caption', async () => {
    await typeCaption('LATESTCONTENT'); const text = await page.evaluate(async () => { backend.saveFile = async p => { outputs.push({ kind: 'svg', data: p.data }); return 'C:\\RepairFixtures\\test.svg'; }; await __app.exportAs('svg'); const xml = new DOMParser().parseFromString(outputs.find(x => x.kind === 'svg').data, 'image/svg+xml'); return [...xml.querySelectorAll('text')].map(t => t.textContent).join(''); }); const r = await state(); assert.equal(r.texts[0].text, 'LATESTCONTENT'); assert(text.includes('LATESTCONTENT')); return { text: r.texts[0].text, svgText: text };
  });
  await test('SAVE-28-01', 'image-copy-commits-caption-into-fragment', async () => {
    await typeCaption('VISIBLE_CURRENT'); await page.evaluate(() => __app.copy(false)); const r = await state(); assert.equal(r.outputs.find(x => x.kind === 'picture').fragment.texts[0].text, 'VISIBLE_CURRENT'); return r;
  });
  await test('OLE-28-03', 'actual-bridge-forwards-session-and-edit-sequence', async () => {
    await page.evaluate(async () => { window.go.main.App.EmbedSync = async p => outputs.push({ kind: 'sync-bridge', request: p }); window.go.main.App.EmbedUpdate = async p => outputs.push({ kind: 'update-bridge', request: p }); await backend.embedSync('{}', new Uint8Array([1, 2]), 'test-session', 17); await backend.embedUpdate('{}', new Uint8Array([3, 4]), 'test-session', 18); });
    const r = await state(); assert.deepEqual(r.outputs.map(x => [x.request.Session, x.request.EditSeq, x.request.EMF]), [['test-session', 17, 'AQI='], ['test-session', 18, 'AwQ=']]); return r;
  });
  for (const receivedSession of ['different-session', '']) await test('OLE-28-03', 'refresh-with-' + (receivedSession ? 'another-session' : 'missing-session') + '-keeps-drawing-orphaned', async () => {
    const r = await page.evaluate(async receivedSession => { __app.embed = { hostApp: 'Word', hostDoc: 'old.docx', session: 'original-session', orphaned: false }; __app.embedSyncSoon = { cancel() {} }; backend.embedState = async () => ({ Session: receivedSession, HostApp: 'PowerPoint', HostDoc: 'other.pptx' }); await __app.refreshEmbed(); return { em: __app.embed, atoms: [...__app.doc.atoms.values()], dirty: __app.dirty }; }, receivedSession);
    assert.equal(r.em.session, 'original-session'); assert.equal(r.em.hostDoc, 'old.docx'); assert.equal(r.em.orphaned, true); assert.equal(r.atoms[0].el, 'C'); assert.equal(r.dirty, true); return r;
  });
  await test('OLE-28-03', 'late-embed-state-cannot-refresh-a-replacement-session', async () => {
    await page.evaluate(() => { __app.embed = { hostApp: 'Word', hostDoc: 'old.docx', session: 'old', orphaned: false }; backend.embedState = () => new Promise(r => window.releaseEmbedState = r); __app.ui.setEmbedded = em => outputs.push({ kind: 'ui-embed', session: em.session }); window.runRefresh = __app.refreshEmbed(); __app.embed = { hostApp: 'PowerPoint', hostDoc: 'new.pptx', session: 'new', orphaned: false }; });
    await page.evaluate(async () => { releaseEmbedState({ Session: 'old', HostApp: 'Word', HostDoc: 'stale.docx' }); await runRefresh; }); const r = await page.evaluate(() => ({ em: __app.embed, outputs })); assert.equal(r.em.session, 'new'); assert.equal(r.outputs.length, 0); return r;
  });
  for (const checked of [false, true]) for (const operation of ['export:mol', 'export:sdf', 'export:smi', 'export:cdxml', 'copy:mol', 'copy:smiles', 'copy:inchi', 'copy:inchikey', 'ole']) await test('AND-OR-known-limitation', (checked ? 'checked-' : 'unchecked-') + operation + '-cancel-emits-nothing-and-keeps-model', async () => {
    const before = await page.evaluate(({ checked, operation }) => {
      const d = new Doc(), c = d.addAtom(0, 0), f = d.addAtom(24, 0, { el: 'F' }), cl = d.addAtom(0, 24, { el: 'Cl' }), br = d.addAtom(-24, 0, { el: 'Br' });
      d.addBond(c.id, f.id, { stereo: 'wedge' }); d.addBond(c.id, cl.id); d.addBond(c.id, br.id);
      const ck = d.addCheck('synthetic import fixture', [{ kind: 'stereo-groups', text: 'AND/OR relation was not retained' }], [c.id]); ck.done = checked; c.chk = ck.id;
      __app.replaceDoc(d); __app.setDirty(false); __app.editor.selectAll(); window.beforeStereo = JSON.stringify(d.toJSON());
      backend.saveFile = async p => { outputs.push({ kind: 'structural-export', data: p.data }); return 'C:\\RepairFixtures\\export'; };
      window.runOutput = operation === 'ole' ? __app.copyOle() : operation.startsWith('export:') ? __app.exportAs(operation.slice(7)) : __app.copyAs(operation.slice(5));
      return beforeStereo;
    }, { checked, operation });
    await page.getByRole('heading', { name: '导出构型信息', exact: true }).waitFor(); assert.equal((await state()).outputs.length, 0);
    assert((await page.locator('.dbody').innerText()).includes('当作绝对构型'));
    await page.getByRole('button', { name: '取消', exact: true }).click(); await page.evaluate(() => runOutput);
    const after = await page.evaluate(() => JSON.stringify(__app.doc.toJSON())); assert.equal(after, before); assert.equal((await state()).outputs.length, 0); return { checked, operation, modelUnchanged: true, outputs: 0 };
  });
  await test('AND-OR-known-limitation', 'ordinary-wedge-without-import-group-does-not-prompt', async () => {
    await page.evaluate(async () => { const d = __app.doc, a = [...d.atoms.values()][0], b = d.addAtom(24, 0, { el: 'F' }); d.addBond(a.id, b.id, { stereo: 'wedge' }); __app.editor.selectAll(); backend.saveFile = async p => { outputs.push({ kind: 'mol', data: p.data }); return 'C:\\RepairFixtures\\ordinary.mol'; }; await __app.exportAs('mol'); });
    const r = await state(); assert.equal(r.outputs.length, 1); assert.equal(await page.locator('.dialog').count(), 0); return { noPrompt: true, outputs: r.outputs.length };
  });
  await test('AND-OR-known-limitation', 'continue-is-one-output-not-mark-checked-and-stale-answer-is-rejected', async () => {
    await page.evaluate(() => { const d = __app.doc, a = [...d.atoms.values()][0], b = d.addAtom(24, 0, { el: 'F' }); d.addBond(a.id, b.id, { stereo: 'wedge' }); const ck = d.addCheck('synthetic import fixture', [{ kind: 'stereo-groups' }], [a.id]); a.chk = ck.id; __app.editor.selectAll(); window.beforeStereo = JSON.stringify(d.toJSON()); backend.saveFile = async p => { outputs.push({ kind: 'mol', data: p.data }); return 'C:\\RepairFixtures\\one.mol'; }; window.runOutput = __app.exportAs('mol'); });
    await page.getByRole('heading', { name: '导出构型信息', exact: true }).waitFor(); await page.getByRole('button', { name: '继续', exact: true }).click(); await page.evaluate(() => runOutput);
    assert.equal(await page.evaluate(() => JSON.stringify(__app.doc.toJSON())), await page.evaluate(() => beforeStereo)); assert.equal((await state()).outputs.length, 1);
    await page.evaluate(() => { window.runOutput = __app.exportAs('mol'); }); await page.getByRole('heading', { name: '导出构型信息', exact: true }).waitFor();
    await page.evaluate(() => __app.recordEdit(() => __app.doc.addAtom(48, 0, { el: 'N' }))); await page.getByRole('button', { name: '继续', exact: true }).click(); await page.evaluate(() => runOutput);
    assert.equal((await state()).outputs.length, 1); return { firstApproved: true, secondPromptedAgain: true, staleApprovalCancelled: true };
  });
  for (const change of ['document', 'edit', 'selection']) await test('async-cut-regression', 'cut-after-' + change + '-does-not-delete-current-content', async () => {
    await page.evaluate(() => { backend.copy = p => { outputs.push({ kind: 'pending-cut', fragment: JSON.parse(p.fragment) }); return new Promise(r => window.releaseCut = r); }; window.runCut = __app.copy(true); });
    await page.waitForFunction(() => !!window.releaseCut);
    if (change === 'document') await page.evaluate(() => __app.openRecent(fileB.Path)); else if (change === 'edit') await page.evaluate(() => __app.recordEdit(() => __app.doc.addAtom(24, 0, { el: 'N' }))); else await page.evaluate(() => __app.editor.clearSelection());
    await page.evaluate(async () => { releaseCut(); await runCut; }); const r = await state(); assert.equal(r.atoms.length, change === 'edit' ? 2 : 1); assert.equal(r.atoms[0].el, change === 'document' ? 'O' : 'C'); assert.equal(r.outputs[0].fragment.atoms[0].el, 'C'); return r;
  });
  await test('async-cut-regression', 'unchanged-selected-cut-removes-only-its-captured-selection', async () => {
    await page.evaluate(() => __app.copy(true)); const r = await state(); assert.equal(r.outputs[0].fragment.atoms[0].el, 'C'); assert.equal(r.atoms.length, 0); assert.equal(r.texts.length, 0); assert.equal(r.dirty, true); return r;
  });
  for (const fixtureName of ['si-isotope-wrong', 'sulfate-numeric-wrong']) for (const operation of ['export', 'copy', 'ole']) await test('old128-name-output-protection', 'cold-failed-RDKit-' + fixtureName + '-' + operation + '-emits-nothing', async () => {
    const fixturePath = path.join(__dirname, '../fixtures/actual128-audit-chem', fixtureName + '.chemdoc');
    const fixture = fs.readFileSync(fixturePath, 'utf8');
    const result = await page.evaluate(async ({ fixture, fixtureName, operation }) => {
      const rd = await import('./js/rdkit.js'), { nameRuleCheckPending } = await import('./js/identity.js');
      __app.loadFileData({ Name: fixtureName + '.chemdoc', Path: 'C:\\RepairFixtures\\' + fixtureName + '.chemdoc', Text: fixture }); __app.editor.selectAll();
      const gen = [...__app.doc.texts.values()].filter(t => t.gen); const pendingBefore = gen.map(t => nameRuleCheckPending(t, __app.doc));
      backend.saveFile = async p => { outputs.push({ kind: 'unexpected-export', data: p.data }); return 'C:\\RepairFixtures\\unexpected.svg'; };
      if (operation === 'export') await __app.exportAs('svg'); else if (operation === 'copy') await __app.copy(false); else await __app.copyOle();
      return { ready: rd.rdkitReady(), pendingBefore, outputs, names: gen.map(t => t.text) };
    }, { fixture, fixtureName, operation });
    assert.equal(result.ready, false); assert(result.pendingBefore.length > 0 && result.pendingBefore.every(Boolean)); assert.equal(result.outputs.length, 0); return result;
  }, { cold: true });
  await test('CLIP-28-01', 'same-doc-control-copies-active-caption', async () => {
    await typeCaption('LATEST'); await page.evaluate(() => __app.copyOle()); const r = await state(); const item = r.outputs.find(x => x.kind === 'ole'); assert(item); assert.equal(item.doc.atoms[0].el, 'C'); assert.equal(item.doc.texts[0].text, 'LATEST'); return r;
  });
})().catch(e => { R.fatal = e.stack; console.error(e); }).finally(async () => {
  await browser?.close(); if (server) await new Promise(r => server.close(r));
  R.sourceModulesAfter = moduleHashes(); R.sourceChanged = Object.keys(R.sourceModulesBefore).filter(k => R.sourceModulesAfter[k] !== R.sourceModulesBefore[k]);
  R.counts = Object.fromEntries(['pass', 'fail', 'setup-error', 'timeout'].map(status => [status, R.tests.filter(t => t.status === status).length]));
  R.counts.notRunFiltered = R.filteredOut?.length || 0;
  fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, JSON.stringify(R, null, 2), { flag: 'wx' });
  console.log(JSON.stringify({ counts: R.counts, pageErrors: R.pageErrors, fatal: R.fatal, sourceChanged: R.sourceChanged })); process.exitCode = R.fatal || R.counts.fail || R.counts['setup-error'] || R.counts.timeout || R.pageErrors.length || R.sourceChanged.length ? 1 : 0;
});
function filePath(name) { return 'C:\\RepairFixtures\\' + name + '.chemdoc'; }
