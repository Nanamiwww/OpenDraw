// Real document commands and bridge, isolated from the operating system clipboard.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const dist = path.resolve(__dirname, '../frontend/dist');
const origin = 'http://opendraw.test';

async function run(browser, desktop) {
  const context = await browser.newContext({locale:'zh-CN', serviceWorkers: 'block' });
  try {
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      const file = path.resolve(dist, url.pathname.slice(1) || 'index.html');
      if (url.origin !== origin || !file.startsWith(dist + path.sep)) return route.abort();
      return route.fulfill({ path: file });
    });
    await context.addInitScript(desktop => {
      if (!desktop) {
        const denied = async () => { throw Error('permission denied'); };
        Object.defineProperty(navigator, 'clipboard', { value: { write: denied, writeText: denied, readText: denied } });
        return;
      }
      const host = window.clipHost = { current: null, busy: false };
      const available = () => { if (host.busy) throw Error('剪贴板正被其他程序占用，请稍后再试'); };
      window.go = { main: { App: {
        GetStartupFile: async () => null,
        OleStatus: async () => ({ Supported: false }),
        CopyToClipboard: async data => {
          available();
          host.current = { Fragment: data.Fragment, Text: data.Text };
        },
        ReadClipboard: async () => { available(); return host.current; },
      } } };
    }, desktop);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin);
    await page.waitForFunction(() => window.__app?.tabs?.items);
    await page.evaluate(async () => {
      const a = window.__app;
      a.ui.closeModal();
      await document.fonts.ready;
      a.history.run(() => a.doc.addText(0, 0, 'A'));
    });
    assert.equal(await page.evaluate(() => __app.copy(false)), true);
    if (desktop) {
      const failed = await page.evaluate(async () => {
        const a = window.__app;
        await a.newDoc();
        a.history.run(() => a.doc.addText(0, 0, 'B'));
        a.editor.selectAll();
        const state = () => ({
          doc: a.history.snapshot(), mark: a.history.lastMark(), dirty: a.dirty, selection: [...a.editor.sel.texts],
        });
        const before = state();
        clipHost.busy = true;
        const copy = await a.copy(false);
        const cut = await a.copy(true);
        return { before, after: state(), copy, cut, nativeTexts: JSON.parse(clipHost.current.Fragment).texts.map(t => t.text) };
      });
      assert.deepEqual(failed.before, failed.after);
      assert.equal(failed.copy, false);
      assert.equal(failed.cut, false);
      assert.deepEqual(failed.nativeTexts, ['A']);
      const formatted = await page.evaluate(async () => {
        const a = window.__app;
        await a.newDoc();
        a.history.run(() => a.doc.addAtom(0, 0, { el: 'C' }));
        a.editor.selectAll();
        document.querySelector('#toasts').replaceChildren();
        const before = a.history.snapshot();
        await a.copyAs('mol');
        return { warned: [...document.querySelectorAll('#toasts .toast')].some(e=>e.textContent.includes('复制失败') && e.textContent.includes('占用')),
          same: before === a.history.snapshot(), nativeTexts: JSON.parse(clipHost.current.Fragment).texts.map(t=>t.text) };
      });
      assert.deepEqual(formatted, { warned: true, same: true, nativeTexts: ['A'] });
      const paste = await page.evaluate(async () => {
        const a = window.__app;
        await a.newDoc();
        await a.paste();
        const whileBusy = {
          empty: a.doc.isEmpty(), dirty: a.dirty, undo: a.history.canUndo(),
          warned: document.querySelector('#toasts').textContent.includes('读取剪贴板失败'),
        };
        clipHost.busy = false;
        await a.paste();
        const pasted = [...a.doc.texts.values()].map(t => t.text);
        a.history.undo();
        return { whileBusy, pasted, emptyAfterUndo: a.doc.isEmpty() };
      });
      assert.deepEqual(paste, { whileBusy: { empty: true, dirty: false, undo: false, warned: true }, pasted: ['A'], emptyAfterUndo: true });
      console.log('PASS desktop copy/cut failures preserve source, selection and clipboard; a failed paste preserves the destination and history; retry reads the native clipboard');
      const platinum = await page.evaluate(async () => {
        const a = window.__app;
        const { Doc } = await import('./js/model.js');
        const { addMolToDoc } = await import('./js/io.js');
        const doc = new Doc();
        const pts = [['Pt', 2, 0, 0], ['N', 0, -1, 0], ['N', 0, 0, 1],
          ['Cl', -1, 1, 0], ['Cl', -1, 0, -1], ['O', 0, 4, 4]];
        const mol = { atoms:pts.map(([el,charge,x,y]) => ({el,charge,x,y})),
          bonds:[1,2,3,4].map(id => ({a:id,b:0,order:9})),
          props:[['OPENDRAW_PT_GEOMETRY','cis'],['OPENDRAW_SOLVATE','water 1']] };
        addMolToDoc(doc,mol);
        a.replaceDoc(doc);
        const pt = [...doc.atoms.values()].find(atom => atom.el === 'Pt');
        const ids = doc.fragmentOf(pt.id);
        const select = chosen => { a.editor.clearSelection(false); chosen.forEach(id => a.editor.sel.atoms.add(id)); a.editor.selectionChanged(); };
        const host = window.go.main.App;
        host.OleStatus = async () => ({ Supported:true, Registered:true, Current:true });
        let embedded;
        host.CopyOle = async payload => { embedded = payload; };
        a.ui.oleCopied = async () => {};
        select(ids);
        const copied = await a.copy(false);
        const props = data => JSON.parse(data).records[0].props;
        const normal = props(clipHost.current.Fragment);
        const ole = await a.copyOle();
        const editable = props(embedded.Doc), privateFormat = props(embedded.Fragment);
        select([pt.id]);
        const before = a.history.snapshot(), oldClip = clipHost.current, oldEmbed = embedded;
        const failedCut = await a.copy(true), failedOle = await a.copyOle();
        const sourceRetained = before === a.history.snapshot() && a.editor.sel.atoms.has(pt.id);
        const clipboardRetained = oldClip === clipHost.current && oldEmbed === embedded;
        select(ids);
        const cut = await a.copy(true), cutProps = props(clipHost.current.Fragment);
        const remainder = [...a.doc.atoms.values()].map(at => at.el);
        const remainderFields = [...a.doc.records.values()][0].props;
        a.history.undo();
        const restoredFields = [...a.doc.records.values()][0].props;
        return { copied, normal, ole, editable, privateFormat, failedCut, failedOle, sourceRetained,
          clipboardRetained, cut, cutProps, remainder, remainderFields, restoredFields };
      });
      const cis = [['OPENDRAW_PT_GEOMETRY','cis']], water = [['OPENDRAW_SOLVATE','water 1']];
      assert.deepEqual(platinum, { copied:true, normal:cis, ole:true, editable:cis, privateFormat:cis,
        failedCut:false, failedOle:false, sourceRetained:true, clipboardRetained:true, cut:true,
        cutProps:cis, remainder:['O'], remainderFields:water, restoredFields:[...cis,...water] });
      console.log('PASS Pt geometry survives ordinary clipboard, editable OLE and cut; incomplete selections preserve source and clipboard; undo restores the complete hydrate');
    } else {
      const result = await page.evaluate(async () => {
        const a = window.__app;
        const { backend } = await import('./js/backend.js');
        await a.newDoc();
        await a.paste();
        const pasted = [...a.doc.texts.values()].map(t => t.text);
        await backend.copyText('CCO');
        const text = await backend.paste();
        return { pasted, text };
      });
      assert.deepEqual(result, { pasted: ['A'], text: { fragment: null, text: 'CCO' } });
      console.log('PASS browser private clipboard retains a structure and then its replacement text when system clipboard access is denied');
    }
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge', chromiumSandbox: true } : {});
  try {
    await run(browser, true);
    await run(browser, false);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
