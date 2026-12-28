// Browser regression for desktop saves. Open/save keyboard shortcuts, tab
// state, serialization and the frontend bridge are real. The simulated Wails
// host keeps files in memory and can delay a write or change one externally.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const dist = path.resolve(__dirname, '../frontend/dist');
const origin = 'http://opendraw.test';
const source = 'C:/test/original.chemdoc';
const copy = 'C:/test/copy.chemdoc';
const alias = 'C:/test/linked-original.chemdoc';
const observed = (Path, Revision) => ({ Path, Revision });

async function run(browser) {
  const context = await browser.newContext({locale:'zh-CN', serviceWorkers: 'block' });
  try {
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      const file = path.resolve(dist, url.pathname.slice(1) || 'index.html');
      if (url.origin !== origin || !file.startsWith(dist + path.sep)) return route.abort();
      return route.fulfill({ path: file });
    });
    await context.addInitScript(({ source, copy, alias }) => {
      const originalText = JSON.stringify({ atoms: [{ id: 1, x: 0, y: 0, el: 'N' }] });
      const disk = new Map([[source, { text: originalText, revision: 'opened' }]]);
      const state = window.saveHost = { disk, requests: [], receipts: [], conflicts: [], dialogTarget: copy, holds: 1 };
      const fileKey = path => path === alias ? source : path;
      window.go = { main: { App: {
        GetStartupFile: async () => null,
        OleStatus: async () => ({ Supported: false }),
        OpenFiles: async () => [{ Path: source, Name: 'original.chemdoc', Text: disk.get(source).text, Revision: disk.get(source).revision }],
        SaveDocument: async request => {
          state.requests.push(request);
          if (state.holds > 0) {
            state.holds--;
            await new Promise(resolve => { state.release = () => { state.release = null; resolve(); }; });
          }
          const target = request.Path || state.dialogTarget;
          const key = fileKey(target);
          const latest = request.ExpectedRevisions.find(r => fileKey(r.Path) === key);
          if (latest && latest.Revision !== disk.get(key)?.revision) {
            state.conflicts.push(target);
            throw Error('磁盘文件已修改');
          }
          const revision = 'saved-' + (state.receipts.length + 1);
          disk.set(key, { text: request.Data, revision });
          state.receipts.push(revision);
          return { Path: target, Revision: revision };
        },
      } } };
    }, { source, copy, alias });

    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin);
    await page.waitForFunction(() => window.__app?.ui?.desktop);
    await page.keyboard.press('Control+o');
    await page.waitForFunction(source => window.__app.filePath === source, source);
    const edit = text => page.evaluate(text => {
      const a = window.__app;
      a.history.run(() => a.doc.addText(0, 0, text));
      a.editor.svg.focus();
    }, text);
    const clean = () => page.waitForFunction(() => !window.__app.tabs.active.dirty);
    const requests = () => page.evaluate(() => window.saveHost.requests.map(r => ({
      path: r.Path, revisions: r.ExpectedRevisions, texts: JSON.parse(r.Data).texts.map(t => t.text),
    })));

    await edit('first');
    await page.keyboard.press('Control+s');
    await page.waitForFunction(() => !!window.saveHost.release);
    await edit('second');
    await page.keyboard.press('Control+s');
    assert.deepEqual(await requests(), [{ path: source, revisions: [observed(source, 'opened')], texts: ['first'] }]);
    await page.evaluate(() => window.saveHost.release());
    await clean();
    assert.deepEqual((await requests())[1], { path: source, revisions: [observed(source, 'saved-1')], texts: ['first', 'second'] });
    console.log('PASS queued Ctrl+S uses opened revision, then the first save receipt');

    await page.evaluate(source => window.saveHost.disk.set(source, { text: 'external edit', revision: 'external' }), source);
    await edit('unsaved after conflict');
    await page.keyboard.press('Control+s');
    await page.waitForFunction(() => document.querySelector('#toasts').textContent.includes('磁盘文件已修改'));
    assert.deepEqual((await requests())[2].revisions, [observed(source, 'saved-2')]);
    assert.deepEqual(await page.evaluate(source => ({
      dirty: window.__app.tabs.active.dirty, path: window.__app.filePath,
      texts: [...window.__app.doc.texts.values()].map(t => t.text), disk: window.saveHost.disk.get(source).text,
    }), source), { dirty: true, path: source, texts: ['first', 'second', 'unsaved after conflict'], disk: 'external edit' });
    console.log('PASS a conflicting save preserves the dirty tab and external file');

    const sourceReceipt = observed(source, 'saved-2');
    const dialogRequest = { path: '', revisions: [sourceReceipt], texts: ['first', 'second', 'unsaved after conflict'] };
    for (const target of [source, alias]) {
      await page.evaluate(target => { window.saveHost.dialogTarget = target; }, target);
      await page.keyboard.press('Control+Shift+s');
      await page.evaluate(() => window.__app.fileSaveQueue);
      assert.deepEqual((await requests()).at(-1), dialogRequest);
      assert.equal(await page.evaluate(() => window.__app.dirty), true);
    }
    assert.deepEqual(await page.evaluate(() => window.saveHost.conflicts), [source, source, alias]);
    assert.equal(await page.evaluate(source => window.saveHost.disk.get(source).text, source), 'external edit');
    console.log('PASS Save As checks the backing revision when the dialog selects the original or an alias');

    await page.evaluate(copy => { window.saveHost.dialogTarget = copy; }, copy);
    await page.keyboard.press('Control+Shift+s');
    await clean();
    assert.equal(await page.evaluate(() => window.__app.filePath), copy);
    const savedAs = (await requests()).at(-1);
    assert.deepEqual(savedAs, dialogRequest);
    await edit('copy edit');
    await page.keyboard.press('Control+s');
    await clean();
    assert.deepEqual((await requests()).at(-1), { path: copy, revisions: [observed(copy, 'saved-3'), sourceReceipt], texts: [...savedAs.texts, 'copy edit'] });
    assert.equal(await page.evaluate(source => window.saveHost.disk.get(source).text, source), 'external edit');
    console.log('PASS Save As starts a new revision baseline for later Ctrl+S');

    await page.evaluate(() => { window.saveHost.holds = 1; });
    await edit('queued on copy');
    await page.keyboard.press('Control+s');
    await page.waitForFunction(() => !!window.saveHost.release);
    await edit('queued dialog');
    await page.keyboard.press('Control+Shift+s');
    await page.keyboard.press('Control+n');
    await page.waitForFunction(() => window.__app.filePath === '');
    await edit('another tab');
    await page.evaluate(() => window.saveHost.release());
    await page.evaluate(() => window.__app.fileSaveQueue);
    const [queued, dialog] = (await requests()).slice(-2);
    assert.deepEqual([queued.path, queued.revisions], [copy, [observed(copy, 'saved-4'), sourceReceipt]]);
    assert.deepEqual(dialog, { path: '', revisions: [observed(copy, 'saved-5'), sourceReceipt], texts: [...queued.texts, 'queued dialog'] });
    assert.deepEqual(await page.evaluate(() => ({
      activePath: window.__app.filePath, activeDirty: window.__app.dirty,
      activeTexts: [...window.__app.doc.texts.values()].map(t => t.text), receipts: window.saveHost.receipts.length,
    })), { activePath: '', activeDirty: true, activeTexts: ['another tab'], receipts: 6 });
    console.log('PASS queued Save As keeps the original tab and uses the preceding save receipt');

    const firstTarget = 'C:/test/untitled-first-save.chemdoc';
    await page.evaluate(target => { window.saveHost.dialogTarget = target; window.saveHost.holds = 2; }, firstTarget);
    await page.keyboard.press('Control+Shift+s');
    await page.waitForFunction(() => !!window.saveHost.release);
    await edit('second unsaved edit');
    await page.keyboard.press('Control+Shift+s');
    await page.evaluate(() => window.saveHost.release());
    await page.waitForFunction(() => !!window.saveHost.release && window.saveHost.receipts.length === 7);
    await page.evaluate(target => {
      window.saveHost.disk.set(target, { text: 'changed during second dialog', revision: 'external-2' });
      window.saveHost.release();
    }, firstTarget);
    await page.evaluate(() => window.__app.fileSaveQueue);
    const [firstDialog, secondDialog] = (await requests()).slice(-2);
    assert.deepEqual(firstDialog.revisions, []);
    const firstReceipt = observed(firstTarget, 'saved-7');
    assert.deepEqual(secondDialog, { path: '', revisions: [firstReceipt], texts: ['another tab', 'second unsaved edit'] });
    assert.deepEqual(await page.evaluate(target => ({
      dirty: window.__app.dirty, conflict: window.saveHost.conflicts.at(-1), disk: window.saveHost.disk.get(target).text,
    }), firstTarget), { dirty: true, conflict: firstTarget, disk: 'changed during second dialog' });
    console.log('PASS a new tab protects the first Save As receipt while its second Save As dialog is open');

    // A previous file of another tab is unrelated to this tab. After the first
    // write, both its spelling and its alias refer to the same in-memory file.
    const saveAs = async target => {
      await page.evaluate(target => { window.saveHost.dialogTarget = target; }, target);
      await page.keyboard.press('Control+Shift+s');
      await page.evaluate(() => window.__app.fileSaveQueue);
    };
    for (const target of [source, alias, source]) {
      await edit('saving ' + target);
      await saveAs(target);
      assert.equal(await page.evaluate(() => window.__app.dirty), false);
    }
    await page.evaluate(source => {
      window.saveHost.disk.set(source, { text: 'external rollback', revision: 'saved-9' });
    }, source);
    await edit('preserve local edit');
    await saveAs(alias);
    assert.deepEqual((await requests()).at(-1).revisions, [observed(source, 'saved-10'), observed(alias, 'saved-9'), firstReceipt]);
    assert.deepEqual(await page.evaluate(source => ({
      dirty: window.__app.dirty, disk: window.saveHost.disk.get(source).text, receipts: window.saveHost.receipts.length,
    }), source), { dirty: true, disk: 'external rollback', receipts: 10 });
    assert.deepEqual(errors, []);
    console.log('PASS the latest observation across aliases rejects an external rollback to older bytes');
    const boundary=await page.evaluate(async()=>{
      const app=window.__app,owner=app.tabs.active,other=app.tabs.items.find(t=>t!==owner);
      const {saveReceipts}=await import('./js/backend.js');
      const current=owner.filePath, initial=owner.fileRevisions.get(current);
      const v=new Map([[current,initial]]);
      for(let i=1;i<512;i++)v.set('C:/test/old-'+i+'.chemdoc','a'.repeat(64));
      const at=saveReceipts(v,current).length;
      v.set('C:/test/extra.chemdoc','b'.repeat(64));
      owner.fileRevisions=v;
      const next='C:/test/fresh-after-boundary.chemdoc';
      window.saveHost.dialogTarget=next;
      await app.queueFileSave({documentSave:true,defaultName:'draft.chemdoc',data:'{}'});
      const req=window.saveHost.requests.at(-1),receipts=req.ExpectedRevisions;
      const big=new Map([[current,initial]]);
      for(let i=1;i<=512;i++)big.set('C:/'+('水'.repeat(1950))+i+'.chemdoc','a'.repeat(64));
      const paths=[other.filePath],saved=saveReceipts(big,current,{defaultName:next,filters:[{DisplayName:'结构',Pattern:'*.chemdoc'}]},paths);
      return [at,receipts.length,receipts.at(-1).Path===current,req.BlockedPaths.includes(other.filePath),
        v.size,v.has(next),saved.length<512,saved.at(-1).Path===current,
        new TextEncoder().encode(saved.map(r=>r.Path+r.Revision).join('')+paths.join('')+next).length<2*1024*1024];
    });
    assert.deepEqual(boundary,[512,512,true,true,512,true,true,true,true]);
    console.log('PASS 512/513 receipts and UTF-8 byte budget preserve active targets and other tabs');
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge', chromiumSandbox: true } : {});
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
