// Search the names actually printed on the welcome panel and inspector.
// Resolve commands via the open dialog and keyboard, never by running a menu
// callback. Use the supplied examples in a fresh browser profile.
const assert = require('node:assert/strict');
const path = require('node:path');
const probe = require('./browser-local.cjs');

probe(async ({ p, frame }) => {
  p.setDefaultTimeout(12000);
  const key = async k => { await p.keyboard.press(k); await frame(); };
  const langs = ['zh-CN', 'en', 'zh-TW', 'de', 'ja', 'ko', 'fr', 'pt', 'es', 'ru'];
  const query = p.locator('.cmd-query input');
  const chosen = p.locator('.cmd-row[aria-selected=true]');
  const search = async name => {
    if (!await query.isVisible()) await key('Control+Shift+P');
    await query.fill(name);
    assert.equal(await chosen.count(), 1, name);
  };
  const language = async code => {
    if (await p.locator('html').getAttribute('lang') === code) return;
    await p.locator('#menubar button').nth(2).click();
    await p.getByText(/Language…$/i).first().click();
    await p.locator('[data-locale="' + code + '"]').click();
    await p.waitForFunction(id => document.documentElement.lang === id && !a.ui.modal, code);
    await frame();
  };
  const open = async (file, arrows) => {
    await p.waitForFunction(() => a.tabs.available());
    const pick = p.waitForEvent('filechooser');
    await key('Control+o');
    await (await pick).setFiles(path.join(__dirname, '../examples', file));
    await p.waitForFunction(n => a.doc.arrows.size === n, arrows);
    await frame();
  };
  const checkHelp = async code => {
    const initial = p.viewportSize();
    const modifier = code === 'de' ? 'Strg' : 'Ctrl';
    const drag = modifier + '+' + await p.evaluate(async () => (await import('./js/i18n.js')).tr('拖动'));
    await key('F1');
    const help = p.locator('.dialog table.keys');
    for (const [width, height] of [[960, 600], [640, 390], [420, 300]]) {
      await p.setViewportSize({ width, height });
      await frame();
      const actual = await help.evaluate(t => {
        const b = t.closest('.dbody'), rows = [...t.rows].filter(r => r.cells.length === 2);
        const broken = [], found = [];
        for (const row of rows) {
          const text = row.cells[0].firstChild;
          if (text?.nodeType !== Node.TEXT_NODE) continue;
          for (const m of text.data.matchAll(/(?:Ctrl|Strg|Shift|Alt)\+[^\s/]+/g)) {
            const range = document.createRange();
            range.setStart(text, m.index);
            range.setEnd(text, m.index + m[0].length);
            found.push(m[0]);
            if (range.getClientRects().length > 1) broken.push(m[0]);
          }
        }
        return { extra: b.scrollWidth - b.clientWidth, share: rows[0].cells[1].offsetWidth / t.offsetWidth, found, broken };
      });
      const where = code + ' F1 at ' + width;
      assert.equal(actual.extra, 0, where);
      // Some translations used to fit horizontally with only one letter per line.
      assert.ok(actual.share >= 0.45, where);
      assert.ok(actual.found.includes(modifier + '+Shift+Alt+L'), where);
      assert.ok(actual.found.includes(drag), where);
      assert.deepEqual(actual.broken, [], where);
    }
    await key('Escape');
    await p.setViewportSize(initial);
    await frame();
  };
  await p.waitForFunction(() => !!a.startupRecovery);
  for (const [name, requirement] of [
    ['整理反应式', '请先绘制反应箭头。'], ['检查反应路线', '请先绘制反应箭头。'],
    ['多步反应投料', '请先绘制反应箭头。'], ['反应条件', '请先选择一根直反应箭头。'],
    ['结构透视', '请先选中完整的分子结构。'],
  ]) {
    await search(name);
    assert.equal(await chosen.getAttribute('aria-disabled'), 'true');
    assert.equal(await chosen.getAttribute('title'), requirement);
    assert.equal(await chosen.getAttribute('aria-description'), requirement);
    await key('Enter');
    assert(await query.isVisible());
  }
  await search('多步');
  assert.match(await p.locator('.cmd-list').innerText(), /检查反应路线/);
  await key('Escape');

  for (const code of langs) {
    await language(code);
    const welcome = p.locator('#emptyState');
    const label = await welcome.locator('[data-act=open]').innerText();
    const lookup = await welcome.locator('[data-act=name]').innerText();
    await search(label);
    assert.match(await chosen.locator('kbd').innerText(), /\+O$/i, code);
    await search(lookup);
    assert.match(await chosen.locator('kbd').innerText(), /\+Shift\+N$/i, code);
    if (code === 'en') {
      await search('Import');
      assert.equal(await chosen.locator('.cmd-label').innerText(), 'Import to canvas');
      await search('multistep');
      assert.equal(await chosen.locator('.cmd-label').innerText(), 'Multistep quantities');
    }
    await key('Escape');
  }

  await open('route.chemdoc', 6);
  const state = () => p.evaluate(() => [JSON.stringify(a.doc.toJSON()), a.history.position()]);
  const before = await state();
  for (const code of langs) {
    await language(code);
    await key('Control+a');
    const inspector = p.locator('#inspector');
    const name = await inspector.locator('.inspect-grid').innerText();
    const rotate = inspector.locator('.opgrid .opbtn').nth(1);
    const full = await rotate.getAttribute('title');
    await search(await rotate.innerText());
    assert.equal(await chosen.locator('.cmd-label').innerText(), full, code);
    await search(name);
    assert.match(await chosen.locator('kbd').innerText(), /\+Shift\+X$/i, code);
    assert.equal(await chosen.getAttribute('aria-description'), null);
    await key('Enter');
    await p.locator('.dialog .reaction-arrange').waitFor();
    assert.equal((await p.locator('.dialog').innerText()).split('\n')[0], name.replace(/…$/, ''), code);
    await key('Escape'); await key('Escape');
    await checkHelp(code);
  }
  assert.deepEqual(await state(), before);

  await language('zh-CN');
  await open('reaction-worksheet.chemdoc', 1);
  await search('反应条件');
  assert.equal(await chosen.getAttribute('aria-disabled'), 'false');
  assert.equal(await chosen.getAttribute('aria-description'), null);
  await key('Escape');
  await p.locator('#menubar button').nth(3).click();
  await p.locator('#popups .mi-label').getByText('反应绘制', { exact: true }).hover();
  const condition = p.locator('#popups .mi').filter({ hasText: '反应条件…' });
  await condition.waitFor();
  assert.equal(await condition.getAttribute('aria-description'), null);
  console.log('Ten locales, welcome labels, rotation, route search, disabled command hints and F1 at three widths passed.');
}, { width: 960, height: 600, secure: true });
