// Actual product UI in headless Edge; diagnosis/clipboard/file bridges are
// controlled. Never starts Office, changes registration or uses the desktop.
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), assert = require('assert/strict');
const args = process.argv.slice(2), arg = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const source = path.resolve(arg('--source', path.join(__dirname, '../..'))), dist = path.join(source, 'frontend/dist');
const output = path.resolve(arg('--out', 'diag-ui-results.json')), filter = arg('--filter', '');
if (fs.existsSync(output)) throw Error('Existing output protected: ' + output);
const { chromium } = require(process.env.OPENDRAW_PLAYWRIGHT_PATH || 'playwright');
const hashes = () => Object.fromEntries(fs.readdirSync(path.join(dist, 'js')).filter(n => n.endsWith('.js')).sort().map(n => [n, crypto.createHash('sha256').update(fs.readFileSync(path.join(dist, 'js', n))).digest('hex')]));
const R = { scope: 'Actual product headless Edge DOM. Synthetic bridge states and controllable async gates; no native EXE, Office, registry, real clipboard, user files, or Windows scaling test.', source, tests: [], pageErrors: [], sourceModulesBefore: hashes() };
let browser, context, page, server, origin;
async function fresh() {
  await context?.close(); context = await browser.newContext({locale:'zh-CN', viewport: { width: 1024, height: 720 } });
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
  await test('pending-start-is-single-flight-and-visible', async () => {
    await show(); await button('开始诊断').waitFor();
    await page.evaluate(() => { diag.start = () => new Promise(r => diag.gate = r); const b = [...document.querySelectorAll('.dfoot button')].find(x => x.textContent === '开始诊断'); b.click(); b.click(); });
    const r = await details(); assert.equal(r.calls.start, 1); assert.match(r.body, /正在开始|正在准备/); assert(r.buttons.some(b => /关闭|后台/.test(b.label) && !b.disabled)); return r;
  });
  await test('reopen-during-start-does-not-offer-second-start', async () => {
    await show(); await button('开始诊断').waitFor(); await page.evaluate(() => { diag.start = () => new Promise(r => diag.gate = r); document.querySelector('.dfoot button.primary').click(); __app.ui.closeModal(); __app.ui.showOfficeDiag(); });
    await page.waitForTimeout(30); const r = await details(); assert.equal(r.calls.start, 1); assert(!r.buttons.some(b => /开始诊断|再诊断一次/.test(b.label) && !b.disabled)); assert.match(r.body, /正在开始|正在准备/); return r;
  });
  await test('initial-state-read-failure-is-not-an-idle-intro', async () => {
    await page.evaluate(() => { diag.state = async () => { throw Error('synthetic bridge read failed'); }; }); await show(); await page.waitForTimeout(40);
    const r = await details(); assert.match(r.body, /读不到|读取.*失败|无法读取/); assert(!r.buttons.some(b => b.label === '开始诊断' && !b.disabled)); return r;
  });
  for (const reply of ['resolve', 'reject']) for (const completed of [true, false]) await test(`late-stop-${reply}-${completed ? 'after-done' : 'after-new-progress'}`, async () => {
    await page.evaluate(() => { diag.value = stateOf('A'); diag.stop = () => new Promise((resolve, reject) => diag.stopReply = { resolve, reject }); });
    await show(); await button('停止').waitFor(); await button('停止').click();
    await page.waitForFunction(() => !!diag.stopReply);
    await page.evaluate(done => { diag.value = stateOf('A', done); diag.value.Items = [{ Name: 'new-progress-A', Status: 'pass' }]; diag.value.Counts = { Pass: 1 }; }, completed);
    await page.waitForFunction(() => document.querySelector('.diag-list')?.textContent.includes('new-progress-A'));
    await page.evaluate(reply => reply === 'resolve' ? diag.stopReply.resolve() : diag.stopReply.reject(Error('late synthetic stop error')), reply);
    await page.waitForTimeout(650);
    const r = await details(); assert.equal(await page.locator('.diag-item').count(), 1); assert.match(r.body, /new-progress-A/);
    assert.equal(r.buttons.some(b => b.label === '再诊断一次'), completed);
    if (completed) assert.doesNotMatch(r.body, /正在进行|正在请求停止|无法停止|正在等待清理/);
    return r;
  });
  await test('stop-click-after-polls-preserves-current-progress', async () => {
    await page.evaluate(() => { diag.value = stateOf('A'); diag.value.Stage = 'step-1'; diag.value.Items = [{ Name: 'row-1', Status: 'pass' }]; diag.stop = () => new Promise(resolve => diag.stopReply = resolve); });
    await show(); await button('停止').waitFor();
    await page.evaluate(() => { diag.value = { ...diag.value, Stage: 'step-2', Items: [...diag.value.Items, { Name: 'row-2', Status: 'pass' }] }; });
    await page.waitForFunction(() => document.querySelector('.diag-stage')?.textContent.includes('step-2'));
    await button('停止').click();
    const beforeReply = await details(); assert.match(beforeReply.body, /step-2/); assert.doesNotMatch(beforeReply.body, /step-1/); assert.equal(await page.locator('.diag-item').count(), 2);
    await page.evaluate(() => diag.stopReply()); await page.waitForTimeout(850);
    const afterReply = await details(); assert.match(afterReply.body, /step-2/); assert.equal(await page.locator('.diag-item').count(), 2);
    assert.deepEqual(afterReply.calls.stop, ['A']); return { beforeReply, afterReply };
  });
  await test('stop-is-bound-to-visible-run', async () => {
    await page.evaluate(() => { diag.value = stateOf('A'); }); await show(); await button('停止').waitFor();
    await page.evaluate(() => { diag.value = stateOf('B'); }); await button('停止').click();
    const r = await details(); assert.deepEqual(r.calls.stop, ['A']); assert.equal(r.calls.legacyStop, 0); return r;
  });
  await test('stop-error-is-visible-and-retryable', async () => {
    await page.evaluate(() => { diag.value = stateOf('A'); diag.stopError = 'synthetic stop refused'; }); await show(); await button('停止').click(); await page.waitForTimeout(30);
    const r = await details(); assert.match(r.body, /停止.*失败|无法停止|未能停止/); assert(r.buttons.some(b => b.label === '停止' && !b.disabled)); return r;
  });
  await test('copy-result-is-the-visible-approved-snapshot', async () => {
    await page.evaluate(() => { diag.value = stateOf('A', true); }); await show(); await button('复制结果').waitFor();
    await page.evaluate(() => { diag.value = stateOf('B', true); }); await button('复制结果').click();
    const r = await details(); assert.equal(r.calls.copy.length, 1); assert.match(r.calls.copy[0], /result-A/); assert.doesNotMatch(r.calls.copy[0], /result-B/); return r;
  });
  await test('open-folder-is-bound-to-visible-report', async () => {
    await page.evaluate(() => { diag.value = stateOf('A', true); }); await show(); await button('打开报告文件夹').waitFor();
    await page.evaluate(() => { diag.value = stateOf('B', true); }); await button('打开报告文件夹').click(); await page.waitForTimeout(30);
    const r = await details(); assert.deepEqual(r.calls.folders, ['A']); assert.equal(r.calls.legacyFolder, 0); assert.match(r.body, /报告已切换/); return r;
  });
  await test('stop-no-reply-is-unconfirmed-and-retryable', async () => {
    await page.evaluate(() => { diag.value = stateOf('A'); diag.stop = () => new Promise(r => { diag.oldStop = r; }); }); await show(); await button('停止').click();
    await page.waitForTimeout(8200); let r = await details(); assert.match(r.body, /未收到停止确认/); assert(r.buttons.some(b => b.label === '停止' && !b.disabled));
    await page.evaluate(() => { diag.stop = null; }); await button('停止').click(); await page.waitForTimeout(30);
    r = await details(); assert.deepEqual(r.calls.stop, ['A', 'A']); assert.match(r.body, /等待清理完成/); return r;
  });
  await test('late-start-cannot-dismiss-another-dialog', async () => {
    await show(); await button('开始诊断').waitFor(); await page.evaluate(async () => { diag.start = () => new Promise(r => diag.gate = r); document.querySelector('.dfoot button.primary').click(); await Promise.resolve(); __app.ui.askSave('Unrelated').then(x => window.saveChoice = x); diag.value = stateOf('A'); diag.gate(diag.value); });
    await page.waitForTimeout(40); const r = await details(); assert.match(r.body, /Unrelated/); assert.equal(await page.evaluate(() => window.saveChoice), undefined); await page.keyboard.press('Escape'); assert.equal(await page.evaluate(() => window.saveChoice), 'cancel'); return r;
  });
  await test('running-stage-shows-wait-age-and-allows-close', async () => {
    await page.evaluate(() => { diag.value = stateOf('A'); }); await show(); await button('停止').waitFor();
    const r = await details(); assert.match(r.body, /Word：等待双击测试结构/); assert.match(r.body, /已 6\d 秒/); assert.equal(await button('关闭窗口').count(),0); await button('在后台继续').click(); assert.equal(await page.getByRole('dialog').count(), 0); assert.equal(r.calls.legacyStop, 0); assert.equal(r.calls.stop.length, 0); return r;
  });
  await test('stop-request-during-start-waits-for-the-owned-run', async () => {
    await show(); await button('开始诊断').waitFor(); await page.evaluate(() => { diag.start = () => new Promise(r => diag.gate = r); document.querySelector('.dfoot button.primary').click(); });
    await button('停止').click(); await page.evaluate(() => { diag.value = stateOf('A'); diag.gate(diag.value); }); await page.waitForTimeout(40);
    const r = await details(); assert.deepEqual(r.calls.stop, ['A']); assert.equal(r.calls.legacyStop, 0); assert.doesNotMatch(r.body, /全部通过/); return r;
  });
  await test('start-failure-is-visible-and-an-explicit-retry-is-allowed', async () => {
    await show(); await button('开始诊断').waitFor(); await page.evaluate(() => { diag.start = async () => { throw Error('synthetic start refused'); }; }); await button('开始诊断').click(); await page.waitForTimeout(30);
    const r = await details(); assert.match(r.body + r.toasts.join(' '), /无法开始诊断/); assert(r.buttons.some(b => b.label === '开始诊断' && !b.disabled)); return r;
  });
  await test('state-timeout-is-incomplete-and-a-late-reply-cannot-replace-retry', async () => {
    await page.evaluate(() => { diag.state = () => new Promise(r => { diag.oldRead ||= r; }); }); await show(); await page.waitForTimeout(8200);
    let r = await details(); assert.match(r.body, /无法读取诊断状态/); assert.doesNotMatch(r.body, /全部通过/);
    await page.evaluate(() => { diag.state = async () => stateOf('B', true); }); await button('重试').click(); await button('复制结果').waitFor();
    await page.evaluate(() => diag.oldRead(stateOf('A', true))); await page.waitForTimeout(40); r = await details(); assert.match(r.body, /result-B/); assert.doesNotMatch(r.body, /result-A/); return r;
  });
  await test('polling-keeps-stop-keyboard-focus-and-esc-only-closes-view', async () => {
    await page.evaluate(() => { diag.value = stateOf('A'); }); await show(); await button('停止').focus(); await page.waitForTimeout(850);
    const focused = await page.evaluate(() => document.activeElement?.textContent); assert.equal(focused, '停止'); await page.keyboard.press('Escape');
    const r = await details(); assert.equal(await page.getByRole('dialog').count(), 0); assert.deepEqual(r.calls.stop, []); assert.equal(r.calls.legacyStop, 0); return { ...r, focused };
  });
  await test('unconfirmed-skipped-results-are-not-shown-as-pass', async () => {
    await page.evaluate(() => { diag.value = { ...stateOf('A', true), Result: 'unconfirmed', Items: [{ Name: 'Skipped check', Status: 'skipped' }, { Name: 'Unconfirmed check', Status: 'unconfirmed' }], Counts: { Pass: 0, Skipped: 1, Unconfirmed: 1 } }; }); await show(); await button('复制结果').waitFor();
    const r = await details(); assert.match(r.body, /未执行/); assert.match(r.body, /未执行 1 项/); assert.match(r.body, /未确认 1 项/); assert.doesNotMatch(r.body, /全部通过/); return r;
  });
  await test('modal-focus-tab-enter-escape-never-clicks-canvas', async () => {
    await page.evaluate(() => { __app.ui.toast('Long ordinary notice', 'info', null, 0, { detail: Array.from({ length: 20 }, (_, i) => ({ text: 'entry ' + i })) }); });
    await show(); await button('开始诊断').waitFor(); await page.keyboard.press('Tab'); const r = await details(); assert.equal(r.focusedInside, true); await page.keyboard.press('Escape'); assert.equal(await page.getByRole('dialog').count(), 0); assert.equal(r.calls.start, 0); return r;
  });
})().catch(e => { R.fatal = e.stack; }).finally(async () => {
  await browser?.close(); if (server) await new Promise(r => server.close(r)); R.sourceModulesAfter = hashes(); R.sourceChanged = Object.keys(R.sourceModulesBefore).filter(n => R.sourceModulesBefore[n] !== R.sourceModulesAfter[n]);
  R.counts = Object.fromEntries(['pass', 'fail', 'setup-error', 'timeout'].map(s => [s, R.tests.filter(t => t.status === s).length]));
  fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, JSON.stringify(R, null, 2), { flag: 'wx' }); console.log(JSON.stringify({ counts: R.counts, pageErrors: R.pageErrors, sourceChanged: R.sourceChanged, fatal: R.fatal }));
  process.exitCode = R.fatal || R.counts.fail || R.counts['setup-error'] || R.counts.timeout || R.pageErrors.length || R.sourceChanged.length ? 1 : 0;
});
