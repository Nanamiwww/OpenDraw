// Browser integration checks for rule-5 Chinese grouping migration.
// Requires Playwright and Edge; no network, native clipboard or Office.
// node tools/test_name_rule_migration.cjs --out <evidence-directory>
// Set PLAYWRIGHT_MODULE to a local Playwright package if it is not installed.
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../frontend/dist');
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/actual124-trialkyl.chemdoc'), 'utf8'));
const outAt = process.argv.indexOf('--out');
const out = outAt >= 0 ? path.resolve(process.argv[outAt + 1]) : null;
if (out) fs.mkdirSync(out, { recursive: true });
const R = { scope: 'B: isolated frontend in headless Edge. Backend/clipboard/Office calls intercepted, external network blocked. Not native EXE or Office verification.', tests: [], errors: [] };
let server, browser, ctx, page, origin;
function mockNativeApp(startup) {
  window.go = { main: { App: {
    GetStartupFile: async () => startup && {Name:'actual124-trialkyl.chemdoc',Path:'',Text:JSON.stringify(startup)},
    EmbedState: async () => ({Active:false}),
    OleStatus: async () => ({Supported:true,Registered:true,Current:true,ReadError:''}),
    CopyOle: async payload => window.outputs.push({kind:'ole', ...payload}),
    OfficeDiagState: async () => ({}),
    SetDirty: () => {},
  } } };
}

async function exportedLabels() {
  return page.evaluate(() => {
    const xml = new DOMParser().parseFromString(outputs[0].data, 'image/svg+xml');
    if (xml.querySelector('parsererror') || xml.documentElement.localName !== 'svg') throw Error('Invalid SVG output');
    return Array.from(xml.getElementsByTagNameNS('http://www.w3.org/2000/svg','text'), label => label.textContent);
  });
}

async function fresh(data = fixture) {
  if (ctx) await ctx.close();
  ctx = await browser.newContext({locale:'zh-CN', viewport: { width: 1280, height: 850 } });
  await ctx.route('**/*', r => r.request().url().startsWith(origin + '/') ? r.continue() : r.abort());
  await ctx.addInitScript(mockNativeApp, null);
  page = await ctx.newPage();
  page.on('pageerror', e => R.errors.push(e.message));
  await page.goto(origin);
  await page.waitForFunction(() => window.__app?.ui?.toolButtons?.length);
  await page.evaluate(async data => {
    const r = await import('./js/rdkit.js'); await r.loadRDKit('lib/');
    const { Doc } = await import('./js/model.js');
    __app.replaceDoc(Doc.fromJSON(data)); __app.editor.selectAll(); __app.editor.fit(); __app.ui.refresh();
    const { backend } = await import('./js/backend.js');
    window.outputs = []; window.operationDone = false;
    backend.saveFile = async o => { outputs.push({ kind: 'save', name: o.defaultName, data: o.data }); return o.defaultName; };
    backend.copy = async o => { outputs.push({ kind: 'copy', ...o }); };
    backend.copyText = async text => { outputs.push({ kind: 'text', text }); };
    backend.oleCopied = async () => {};
    __app.ui.oleCopied = async () => {};
    Object.defineProperty(backend, 'desktop', { configurable: true, get: () => true });
  }, data);
}
const current = () => page.evaluate(async () => { const { nameStale } = await import('./js/identity.js'); return [...__app.doc.texts.values()].map(t => ({ id: t.id, text: t.text, gen: t.gen, stale: nameStale(__app.doc, t) })); });
// Reproduce desktop startup-file loading while the real WASM fetch is held.
// No manual loadRDKit(), replacement document, selection or canvas gesture.
async function coldStartup(data = fixture) {
  if (ctx) await ctx.close();
  ctx = await browser.newContext({locale:'zh-CN', viewport: { width: 1280, height: 850 } });
  await ctx.route('**/*', r => r.request().url().startsWith(origin + '/') ? r.continue() : r.abort());
  let release;
  const gate = new Promise(r => release = r);
  await ctx.route('**/RDKit_minimal.wasm', async r => { const action = await gate; if (action === 'fail') await r.abort(); else await r.continue(); });
  await ctx.addInitScript(mockNativeApp, data);
  page = await ctx.newPage(); page.on('pageerror', e => R.errors.push(e.message));
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__app?.doc?.texts?.size === 1);
  await page.evaluate(async () => {
    const { backend } = await import('./js/backend.js'); window.outputs = []; window.operationDone = false;
    backend.saveFile = async o => { outputs.push({ kind: 'save', data: o.data }); return o.defaultName; };
    backend.copy = async o => outputs.push({ kind: 'copy', ...o });
    backend.copyText = async text => outputs.push({ kind: 'text', text });
    __app.ui.oleCopied = async () => {};
  });
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(async () => (await import('./js/rdkit.js')).rdkitReady()), false);
  assert.equal(await page.locator('.name-stale').count(), 0);
  return release;
}
async function test(name, fn) {
  try { await fresh(); const detail = await fn(); R.tests.push({ name, status: 'pass', detail }); console.log('PASS ' + name); }
  catch (e) { R.tests.push({ name, status: 'fail', error: e.stack }); if (out && page) await page.screenshot({ path: path.join(out, 'failure-' + R.tests.length + '.png') }).catch(() => {}); console.error('FAIL ' + name + ': ' + e.message); }
}
async function start(operation) { await page.evaluate(operation => { window.operationDone = false; window.operationError = null; const a = __app; const f = operation.startsWith('export:') ? a.exportAs(operation.slice(7), { selection: false }) : operation === 'copy' ? a.copy(false) : operation === 'cut' ? a.copy(true) : operation === 'svg' ? a.copyAs('svg') : a.copyOle(); Promise.resolve(f).then(() => window.operationDone = true, e => { window.operationError = e.message; window.operationDone = true; }); }, operation); }
async function choice(label) { await page.locator('.dialog').getByRole('button', { name: label, exact: true }).click(); await page.waitForFunction(() => window.operationDone); assert.equal(await page.evaluate(() => window.operationError), null); }
async function expectStaleDialog() { await page.locator('.dialog').waitFor(); const text = await page.locator('.dialog').textContent(); assert(text.includes('名称已过期')); assert(text.includes('按旧版规则生成')); assert(!text.includes('可能缺少立体位次')); return text; }
(async () => {
  server = http.createServer((q, r) => {
    const rel = decodeURIComponent(new URL(q.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html';
    const p = path.resolve(root, rel); if (!p.startsWith(root + path.sep)) { r.writeHead(403); r.end(); return; }
    fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': ({ '.js': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.html': 'text/html' }[path.extname(p)] || 'application/octet-stream') }); r.end(e ? 'missing' : b); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.EDGE_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, chromiumSandbox: true });
  await test('real 1.0.24 fixture loads intact and expires only by rule', async () => {
    const s = await current(); assert.equal(s[0].text, 'N,N-二十二基十二-1-胺'); assert.equal(s[0].gen.eng, 'OpenDraw 1.0.24'); assert.equal(s[0].gen.ver, 4); assert.equal(s[0].stale, 'rules');
    assert.equal(await page.evaluate(() => __app.doc.atoms.size), fixture.atoms.length);
    if (out) await page.screenshot({ path: path.join(out, 'old-name-loaded.png') }); return s;
  });
  for (const operation of ['export:svg', 'export:png', 'export:emf', 'export:cdxml', 'copy', 'cut', 'svg', 'ole']) await test(operation + ' asks before emitting the old name; cancel preserves document', async () => {
    const before = await page.evaluate(() => __app.doc.toJSON()); await start(operation); const dialog = await expectStaleDialog();
    assert.equal(await page.evaluate(() => outputs.length), 0); if (out && operation === 'export:svg') await page.screenshot({ path: path.join(out, 'old-name-export-warning.png') });
    await choice('取消'); assert.deepEqual(await page.evaluate(() => __app.doc.toJSON()), before); assert.equal(await page.evaluate(() => outputs.length), 0); return { dialog };
  });
  await test('SVG omission leaves old text in drawing but out of exported picture', async () => {
    await start('export:svg'); await expectStaleDialog(); await choice('不含旧名称');
    const o = await page.evaluate(() => outputs[0]); assert(!(await exportedLabels()).includes(fixture.texts[0].text)); assert.equal((await current())[0].text, fixture.texts[0].text); if (out) fs.writeFileSync(path.join(out, 'old-name-omitted.svg'), o.data); return { excludesOld: true, drawingUnchanged: true };
  });
  await test('explicit include keeps old name only after the warning', async () => {
    await start('export:svg'); await expectStaleDialog(); await choice('包含旧名称'); assert((await exportedLabels()).includes(fixture.texts[0].text)); return { explicitlyIncluded: true };
  });
  await test('regenerate from warning, undo/redo and save/reload retain rule status', async () => {
    await start('export:svg'); await expectStaleDialog(); await choice('重新生成'); await page.waitForFunction(() => !__app._naming && [...__app.doc.texts.values()][0].text === 'N,N-二(十二烷基)十二烷-1-胺');
    const regenerated = await current(); assert.equal(regenerated[0].stale, null); assert.equal(regenerated[0].gen.ver, await page.evaluate(async () => (await import('./js/naming.js')).NAMING_VERSION)); assert.equal(await page.evaluate(() => outputs.length), 0);
    await page.getByTitle('撤销 (Ctrl+Z)', { exact: true }).click(); assert.equal((await current())[0].stale, 'rules');
    await page.getByTitle('重做 (Ctrl+Y)', { exact: true }).click(); assert.equal((await current())[0].stale, null);
    const saved = await page.evaluate(() => __app.doc.toJSON()); if (out) fs.writeFileSync(path.join(out, 'actual124-regenerated.chemdoc'), JSON.stringify(saved, null, 2));
    await fresh(saved); assert.equal((await current())[0].stale, null); await start('export:svg'); await page.waitForFunction(() => window.operationDone); const o = await page.evaluate(() => outputs[0]); assert((await exportedLabels()).includes('N,N-二(十二烷基)十二烷-1-胺')); if (out) fs.writeFileSync(path.join(out, 'regenerated.svg'), o.data); return regenerated;
  });
  await test('user manually edits a generated name into ordinary text', async () => {
    await page.evaluate(() => __app.editor.editText([...__app.doc.texts.keys()][0]));
    const input = page.locator('.caption-editor').getByRole('textbox', {name:'编辑文字', exact:true});
    assert.equal(await input.inputValue(), fixture.texts[0].text);
    assert.ok(await input.evaluate(el => el === window.__app.editor.editing.input));
    await input.fill('用户手写：N,N-二十二基十二-1-胺');
    await input.press('Control+Enter');
    await page.waitForFunction(() => !__app.editor.editing);
    const s = await current(); assert.equal(s[0].text, '用户手写：N,N-二十二基十二-1-胺'); assert.equal(s[0].gen, undefined); assert.equal(s[0].stale, null); return s;
  });
  await test('plain handwritten text and unrelated generated text are not invalidated', async () => {
    await page.evaluate(() => { const t = [...__app.doc.texts.values()][0]; delete t.gen; __app.doc.touch(); }); assert.equal((await current())[0].stale, null);
    await fresh(); await page.evaluate(() => { const t = [...__app.doc.texts.values()][0]; t.text = '二十二基磷烷'; __app.doc.touch(); }); assert.equal((await current())[0].stale, null); return { ordinary: true, unrelatedText: true };
  });
  await test('correct old dimethyl name remains valid', async () => {
    await page.evaluate(async () => { const a = __app, d = a.freshDoc(); a.insertChemText(d, 'CCN(C)C', { x: 0, y: 0 }); a.replaceDoc(d); a.editor.selectAll(); await a.generateNames('zh'); const t = [...d.texts.values()][0]; t.gen.ver = 4; t.gen.eng = 'OpenDraw 1.0.24'; d.touch(); });
    const s = await current(); assert.equal(s[0].stale, null); return s;
  });
  await test('correct old single docosyl chain is not confused with two dodecyl groups', async () => {
    await page.evaluate(async () => { const a = __app, d = a.freshDoc(); a.insertChemText(d, 'CCCCCCCCCCCCCCCCCCCCCCN', { x: 0, y: 0 }); a.replaceDoc(d); a.editor.selectAll(); await a.generateNames('zh'); const t = [...d.texts.values()][0]; t.gen.ver = 4; t.gen.eng = 'OpenDraw 1.0.24'; d.touch(); });
    const s = await current(); assert.equal(s[0].stale, null); assert(s[0].text.includes('二十二')); return s;
  });
  await test('correct grouping made under an old revision remains valid', async () => {
    await page.evaluate(() => { const t = [...__app.doc.texts.values()][0]; t.text = 'N,N-二(十二基)十二-1-胺'; __app.doc.touch(); }); assert.equal((await current())[0].stale, null); return { oldButCorrect: true };
  });
  await test('document switch during stale warning cancels output', async () => {
    await start('export:svg'); await expectStaleDialog(); await page.evaluate(() => __app.replaceDoc(__app.freshDoc())); await choice('包含旧名称'); assert.equal(await page.evaluate(() => outputs.length), 0); assert.equal(await page.evaluate(() => __app.doc.atoms.size), 0); return { outputCancelled: true };
  });
  await test('isotope or bond modification still uses structural invalidation', async () => {
    await page.evaluate(() => { const a = [...__app.doc.atoms.values()][0]; a.iso = 13; __app.doc.touch(); }); assert.equal((await current())[0].stale, 'changed'); return { stale: 'changed' };
  });
  await test('editable object close asks before writing old name back; cancel stays in editor', async () => {
    await page.evaluate(async () => { const { backend } = await import('./js/backend.js'); backend.ackClose = () => {}; backend.embedUpdate = async (...args) => outputs.push({ kind: 'embedUpdate', args }); __app.embed = { closing: false, broken: false, orphaned: false, hostDoc: 'migration-test.docx' }; window.operationDone = false; __app.closeEmbedded(true).then(() => window.operationDone = true); });
    const dialog = await expectStaleDialog(); await page.locator('.dialog').getByRole('button', { name: '返回编辑', exact: true }).click(); await page.waitForFunction(() => window.operationDone); assert.equal(await page.evaluate(() => outputs.length), 0); assert.equal(await page.evaluate(() => __app.embed.closing), false); await page.evaluate(() => __app.embed = null); return { dialog, noWriteBack: true };
  });
  await test('synthetic old numeric acyl ester name expires only for restored grouping', async () => {
    await page.evaluate(async () => { const a = __app, d = a.freshDoc(); a.insertChemText(d, 'CCCCCCCCCCCC(=O)OCCOC(=O)CCCCCCCCCCC', { x: 0, y: 0 }); a.replaceDoc(d); a.editor.selectAll(); await a.generateNames('zh'); const t = [...d.texts.values()][0]; if (!t) throw new Error('ester test input was refused'); window.correctEster = t.text; t.text = t.text.replace(/([一二三四五六七八九十])\(([一二三四五六七八九十][^()]*)\)/g, '$1$2'); if (t.text === correctEster) throw new Error('ester control lacks a numeral grouping'); t.gen.ver = 4; t.gen.eng = 'synthetic migration control'; d.touch(); });
    const s = await current(); assert.equal(s[0].stale, 'rules'); return { synthetic: true, correct: await page.evaluate(() => correctEster), oldPattern: s[0].text };
  });
  await test('cold startup draws stale underline on RDKit ready without user interaction', async () => {
    const release = await coldStartup(); release();
    await page.waitForFunction(() => document.querySelectorAll('.name-stale').length === 1);
    assert.equal((await current())[0].stale, 'rules');
    if (out) await page.screenshot({ path: path.join(out, 'cold-startup-ready-stale.png') }); return { startupFile: true, underlineAfterReady: true, userInteraction: false };
  });
  for (const operation of ['export:svg', 'copy', 'ole']) await test('cold ' + operation + ' waits for migration check and then asks', async () => {
    const release = await coldStartup(); await start(operation); await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => outputs.length), 0); assert.equal(await page.evaluate(() => operationDone), false);
    assert.equal(await page.locator('.dialog').count(), 0); release(); await expectStaleDialog(); await choice('取消');
    assert.equal(await page.evaluate(() => outputs.length), 0); return { waited: true, promptedAfterReady: true };
  });
  await test('cold correct old grouped name waits but is not marked stale', async () => {
    const data = structuredClone(fixture); data.texts[0].text = 'N,N-二(十二基)十二-1-胺';
    const release = await coldStartup(data); await start('export:svg'); await page.waitForTimeout(80); assert.equal(await page.evaluate(() => outputs.length), 0);
    release(); await page.waitForFunction(() => operationDone); assert.equal(await page.locator('.dialog').count(), 0); assert.equal((await current())[0].stale, null);
    assert.equal(await page.evaluate(() => outputs.length), 1); return { waited: true, correctOldNamePreserved: true };
  });
  await test('cold engine load failure blocks only the unverified output', async () => {
    const release = await coldStartup(); await start('export:svg'); release('fail'); await page.waitForFunction(() => operationDone);
    assert.equal(await page.evaluate(() => outputs.length), 0); assert.equal((await current())[0].stale, null);
    const toasts = await page.locator('#toasts').textContent(); assert.match(toasts, /无法核对旧名称/); return { noOutput: true, candidateNotDeclaredStale: true };
  });
  for (const change of ['document', 'selection', 'edit']) await test('cold wait cancels output after ' + change + ' changes', async () => {
    const release = await coldStartup(); await start('export:svg');
    await page.evaluate(change => { if (change === 'document') __app.replaceDoc(__app.freshDoc()); else if (change === 'selection') __app.editor.selectAll(); else { [...__app.doc.atoms.values()][0].x += 1; __app.doc.touch(); } }, change);
    release(); await page.waitForFunction(() => operationDone); assert.equal(await page.evaluate(() => outputs.length), 0); assert.equal(await page.locator('.dialog').count(), 0); return { cancelled: true };
  });
  await test('cold handwritten text does not wait for an unrelated rule check', async () => {
    const data = structuredClone(fixture); delete data.texts[0].gen;
    const release = await coldStartup(data); await start('export:svg'); await page.waitForFunction(() => operationDone);
    assert.equal(await page.evaluate(() => outputs.length), 1); assert.equal(await page.evaluate(async () => (await import('./js/rdkit.js')).rdkitReady()), false);
    release(); return { ordinaryTextUnaffected: true };
  });
  for (const action of ['ready', 'fail', 'switch']) await test('cold editable object close guards pending migration: ' + action, async () => {
    const release = await coldStartup();
    await page.evaluate(async () => { const { backend } = await import('./js/backend.js'); backend.ackClose = () => {}; backend.embedUpdate = async (...args) => outputs.push({ kind: 'embedUpdate', args }); __app.embed = { closing: false, broken: false, orphaned: false, hostDoc: 'migration-test.docx' }; window.operationDone = false; __app.closeEmbedded(true).then(() => window.operationDone = true); });
    await page.waitForTimeout(80); assert.equal(await page.evaluate(() => operationDone), false); assert.equal(await page.evaluate(() => outputs.length), 0);
    if (action === 'switch') await page.evaluate(() => __app.replaceDoc(__app.freshDoc()));
    release(action === 'fail' ? 'fail' : undefined);
    if (action === 'ready') { await expectStaleDialog(); await page.locator('.dialog').getByRole('button', { name: '返回编辑', exact: true }).click(); }
    await page.waitForFunction(() => operationDone); assert.equal(await page.evaluate(() => outputs.length), 0); assert.equal(await page.evaluate(() => __app.embed.closing), false); await page.evaluate(() => __app.embed = null);
    return { waited: true, noWriteBack: true };
  });
  await test('RDKit ready refresh preserves a cleared focused data field and its pending edit', async () => {
    const release = await coldStartup();
    await page.evaluate(() => { const a = __app; a.addRecordFor(a.doc.fragments(), 'field refresh control', [['Batch', 'original value'], ['Notes', 'control']]); a.editor.setTool({ kind: 'select' }); a.editor.selectAll(); a.ui.refresh(); });
    await page.getByRole('tab', { name: '数据', exact: true }).click();
    await page.getByRole('button', { name: '编辑字段', exact: true }).click();
    const field = page.getByLabel('字段 Batch 的值', { exact: true }); await field.click(); await field.fill('');
    const before = await page.evaluate(() => ({ active: document.activeElement.getAttribute('aria-label'), value: document.activeElement.value, fields: [...__app.doc.records.values()][0].props }));
    assert.equal(before.value, ''); release(); await require('./browser-local.cjs').until(page,async () => (await import('./js/rdkit.js')).rdkitReady()); await page.waitForTimeout(250);
    const after = await page.evaluate(() => ({ active: document.activeElement.getAttribute('aria-label'), value: document.activeElement.value, fields: [...__app.doc.records.values()][0].props }));
    assert.equal(after.active, before.active); assert.equal(after.value, '');
    await page.keyboard.press('Tab'); assert.equal(await page.getByLabel('字段 Batch 的值', { exact: true }).inputValue(), '');
    assert.equal(await page.evaluate(() => [...__app.doc.records.values()][0].props.find(([k]) => k === 'Batch')[1]), ''); return { before, after, emptyValueCommitted: true };
  });
  for (const operation of ['export', 'embedded-close']) await test('cold ' + operation + ' wait leaves a newer save dialog intact', async () => {
    const release = await coldStartup();
    if (operation === 'export') await start('export:svg');
    else await page.evaluate(async () => { const { backend } = await import('./js/backend.js'); backend.ackClose = () => {}; backend.embedUpdate = async (...args) => outputs.push({ kind: 'embedUpdate', args }); __app.embed = { closing: false, broken: false, orphaned: false, hostDoc: 'migration-test.docx' }; window.operationDone = false; __app.closeEmbedded(true).then(() => window.operationDone = true); });
    await page.waitForTimeout(80); assert.equal(await page.evaluate(() => operationDone), false);
    await page.evaluate(() => { window.saveResult = 'pending'; __app.ui.askSave('newer-dialog.chemdoc').then(r => window.saveResult = r); window.newerSaveModal = __app.ui.modal; });
    release(); await page.waitForFunction(() => operationDone);
    assert.equal(await page.evaluate(() => outputs.length), 0); assert.equal(await page.evaluate(() => __app.ui.modal === newerSaveModal), true); assert.equal(await page.evaluate(() => saveResult), 'pending');
    const text = await page.locator('.dialog').textContent(); assert(text.includes('保存更改')); assert(!text.includes('名称已过期'));
    await page.locator('.dialog').getByRole('button', { name: '取消', exact: true }).click(); await page.waitForFunction(() => saveResult === 'cancel'); if (operation === 'embedded-close') await page.evaluate(() => __app.embed = null);
    return { newerSaveDialogPreserved: true, noOutput: true };
  });
})().catch(e => { R.fatal = e.stack; console.error(e); }).finally(async () => {
  if (browser) await browser.close(); if (server) await new Promise(r => server.close(r));
  R.counts = { pass: R.tests.filter(t => t.status === 'pass').length, fail: R.tests.filter(t => t.status === 'fail').length };
  if (out) fs.writeFileSync(path.join(out, 'migration-results.json'), JSON.stringify(R, null, 2)); console.log(JSON.stringify({ counts: R.counts, errors: R.errors, fatal: R.fatal })); process.exitCode = R.fatal || R.counts.fail || R.errors.length ? 1 : 0;
});
