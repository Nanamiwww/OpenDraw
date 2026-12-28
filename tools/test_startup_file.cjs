// Run with "node tools/test_startup_file.cjs". Uses local frontend assets and
// a mock of the desktop startup-file bridge. The WASM request is held until
// after the bridge returns, so the cold-start ordering is deterministic.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const dist = path.resolve(__dirname, '../frontend/dist');
const origin = 'http://opendraw.test';

async function check(browser, name, text, native, blocker = '') {
  const context = await browser.newContext({locale:'zh-CN', serviceWorkers: 'block' });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  try {
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      const file = path.resolve(dist, url.pathname.slice(1) || 'index.html');
      if (url.origin !== origin || !file.startsWith(dist + path.sep)) return route.abort();
      if (url.pathname.endsWith('.wasm')) await gate;
      await route.fulfill({ path: file });
    });
    await context.addInitScript(file => {
      window.startupReads = 0;
      window.go = { main: { App: {
        EmbedState: async () => ({ Active: false }),
        GetStartupFile: async () => { window.startupReads++; return file; },
      } } };
    }, { Name: name, Path: name, Text: text });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.startupReads === 1);
    const nameLoaded = () => page.waitForFunction(name => window.__app.fileName === name, name.split('.')[0]);
    if (native) await nameLoaded();  // drawing files open while WASM is still pending
    if (blocker) await page.evaluate(blocker => {
      const a = window.__app;
      a.history.run(() => a.doc.addAtom(0, 0, { el: 'N' }));
      if (blocker === 'window close') a.requestClose();
      else a.ui.openModal('Settings', document.createElement('div'), [{ label: 'OK' }]);
    }, blocker);
    release();
    await require('./browser-local.cjs').until(page,async () => (await import('./js/rdkit.js')).rdkitReady());
    if (blocker) {
      if (blocker === 'settings') {
        await page.evaluate(() => {
          window.__app.ui.openModal('Second dialog', document.createElement('div'), [{ label: 'OK' }]);
        });
        assert.equal(await page.getByRole('dialog').getByText('Second dialog').count(), 1);
      } else {
        assert.equal(await page.getByRole('button', { name: '取消', exact: true }).count(), 1);
      }
      assert.equal(await page.evaluate(() => window.__app.tabs.items.length), 1);
      await page.keyboard.press('Escape');
    }
    await nameLoaded();
    const result = await page.evaluate(() => ({
      atoms: [...window.__app.doc.atoms.values()].map(a => a.el),
      titles: [...window.__app.doc.records.values()].map(r => r.name),
      reads: window.startupReads,
      tabs: window.__app.tabs.items.length,
      firstAtoms: [...window.__app.tabs.items[0].doc.atoms.values()].map(a => a.el),
      toasts: document.querySelector('#toasts').textContent,
    }));
    assert.deepEqual(result.atoms, native ? ['N'] : ['C', 'C', 'O']);
    if (!native) assert.deepEqual(result.titles, ['ethanol']);
    assert.equal(result.reads, 1);
    assert.equal(result.tabs, blocker ? 2 : 1);
    if (blocker) assert.deepEqual(result.firstAtoms, ['N']);
    assert.doesNotMatch(result.toasts, /无法打开/);
    assert.deepEqual(errors, []);
    console.log('PASS', name, blocker);
  } finally {
    release();
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge', chromiumSandbox: true } : {});
  try {
    await check(browser, 'startup.smi', 'CCO ethanol', false);
    await check(browser, 'deferred.smi', 'CCO ethanol', false, 'settings');
    await check(browser, 'cancel-close.smi', 'CCO ethanol', false, 'window close');
    await check(browser, 'drawing.chemdoc', JSON.stringify({ atoms: [{ id: 1, x: 0, y: 0, el: 'N' }] }), true);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
