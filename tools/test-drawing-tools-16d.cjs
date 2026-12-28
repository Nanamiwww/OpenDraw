// Real menu, palette, canvas, input and download paths, using only synthetic
// drawings and repository fixtures. No clipboard, native dialogs or network.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const probe = require('./browser-local.cjs');

probe(async ({ p, frame, initialize }) => {
  p.setDefaultTimeout(12000);
  const key = async k => { await p.keyboard.press(k); await frame(); };
  const tool = name => p.locator('#palette .tool[aria-label="' + name + '"]');
  const hover = async xy => {
    await p.mouse.move(205, 189);
    await p.mouse.move(...xy);
    await frame();
  };
  const shot = async name => {
    if (process.env.QA_DIR) await p.screenshot({ path: path.join(process.env.QA_DIR, name + '.png'), scale: 'css' });
  };
  const atom = () => p.evaluate(() => a.doc.atoms.values().next().value);
  const doc = () => p.evaluate(() => JSON.stringify(a.doc.toJSON()));
  const label = p.locator('#canvasWrap input.label-edit');
  const edit = async (pt, text) => {
    await hover(pt);
    await key('F2');
    await label.fill(text);
    await key('Enter');
  };
  const save = async () => {
    const done = p.waitForEvent('download');
    await key('Control+s');
    return fs.readFileSync(await (await done).path());
  };
  const open = async (file, expected) => {
    await p.waitForFunction(() => a.tabs.available());
    const done = p.waitForEvent('filechooser');
    await key('Control+o');
    await (await done).setFiles(file);
    await p.waitForFunction(n => a.doc.atoms.size === n, expected);
    await frame();
  };
  const bounds = () => label.evaluate(input => {
    const box = input.getBoundingClientRect(), wrap = input.closest('#canvasWrap');
    const canvas = wrap.getBoundingClientRect(), panel = document.querySelector('#inspectorFloat').getBoundingClientRect();
    return {
      inBounds: box.left >= canvas.left && box.top >= canvas.top && box.right <= canvas.right && box.bottom <= canvas.bottom,
      exposed: !panel.width || box.right <= panel.left || box.left >= panel.right || box.bottom <= panel.top || box.top >= panel.bottom,
      scroll: [wrap.scrollLeft, wrap.scrollTop], y: box.y, width: box.width, clipped: input.scrollWidth > input.clientWidth + 1,
      px: parseFloat(getComputedStyle(input).fontSize), name: input.getAttribute('aria-label'),
    };
  });
  await p.waitForFunction(() => !!a.startupRecovery);

  // Periodic-table selection is a drawing command. The visible slot must
  // both name the element and allow it to be used again directly.
  await tool('原子 F').click({ button: 'right' });
  await p.locator('.flyout .mi').last().click();
  await p.locator('.ptable [title=Fe]').click();
  await frame();
  assert(await p.locator('#emptyState').isHidden());
  assert.equal(await tool('原子 Fe').getAttribute('aria-pressed'), 'true');
  await tool('单键').click();
  await tool('原子 Fe').click();
  assert.equal(await p.locator('.ptable').count(), 0);
  await p.emulateMedia({ forcedColors: 'active' });
  await tool('原子 Fe').press('Tab'); await frame();
  assert(await tool('原子 Fe').evaluate(b => {
    const marker = getComputedStyle(b, '::before');
    const corner = getComputedStyle(b.querySelector('.split-mark'), '::after');
    return b !== document.activeElement && parseFloat(marker.borderLeftWidth) >= 2 && corner.clipPath !== 'none';
  }));
  await p.emulateMedia({ forcedColors: 'none' });
  await tool('原子 Fe').press('ArrowDown');
  const current = p.locator('.flyout [role=menuitemradio][aria-checked=true]');
  assert.equal(await current.locator('.mi-label').innerText(), '原子 Fe');
  assert(await current.evaluate(e => e === document.activeElement && getComputedStyle(e.querySelector('.mi-label'), '::after').content === '""'));
  await shot('tools-16d-periodic');
  await key('Escape');
  await initialize();
  await p.waitForFunction(() => !!a.startupRecovery);
  await tool('原子 Fe').click();
  await p.mouse.click(290, 212);
  assert.equal((await atom()).el, 'Fe');
  await key('Control+z');
  await p.mouse.move(305, 290);
  await key('7');
  await tool('环庚烷').click({ button: 'right' });
  assert.equal(await current.locator('.mi-label').innerText(), '环庚烷');
  await key('ArrowDown'); await key('Enter');
  assert.equal(await tool('环辛烷').getAttribute('aria-pressed'), 'true');
  await p.mouse.click(315, 257); await frame();
  assert.deepEqual(await p.evaluate(() => [a.doc.atoms.size, a.doc.bonds.size]), [8, 8]);
  await key('Control+z');

  // Rapidly switching tools at a vertex must not revert the preceding bond
  // as the first half of a double click. T intentionally edits its label.
  const pt = [338, 325];
  await tool('单键').click();
  await p.mouse.click(...pt);
  await p.mouse.click(...pt);
  await tool('原子 S').click();
  await p.mouse.click(...pt);
  await frame();
  assert.deepEqual(await p.evaluate(() => [a.doc.atoms.size, a.doc.bonds.size, !!a.editor.editing]), [3, 2, false]);
  assert.equal((await atom()).el, 'S');
  await tool('单键').click(); await p.mouse.click(...pt);
  await key('t'); await p.mouse.click(...pt); await label.waitFor();
  assert.equal(await p.evaluate(() => a.doc.bonds.size), 3);
  await key('Escape');

  // The first wedge displays an actionable notice on the canvas. Popup
  // rows must receive clicks even where they overlap that notice.
  await tool('实楔键').click();
  await p.mouse.click(520, 363); await frame();
  const notice = p.locator('#toasts .toast').filter({ hasText: '显示标记' });
  await notice.waitFor();
  for (const selector of ['#palette .all-tools', '#palette [data-action=templates]', '#styleSwitch']) {
    await p.locator(selector).click(); await frame();
    const covered = await notice.evaluate(t => {
      const panel = document.querySelector('#popups > *');
      const r = t.getBoundingClientRect(), s = panel.getBoundingClientRect();
      const x = Math.max(r.left, s.left), y = Math.max(r.top, s.top);
      const w = Math.min(r.right, s.right) - x, h = Math.min(r.bottom, s.bottom) - y;
      return w > 4 && h > 4 && panel.contains(document.elementFromPoint(x + w / 2, y + h / 2));
    });
    assert(covered, selector + ' obscured by the canvas notice');
    await key('Escape');
    assert.equal(await p.locator('#popups > *').count(), 0);
  }
  await notice.getByRole('button', { name: '关闭' }).click();
  assert.equal(await notice.count(), 0);
  await key('Control+n');

  // The context menu, hover shortcut and palette must agree on changing
  // an element, even when the original carries an isotope and a charge.
  await tool('单键').click(); await p.mouse.click(...pt); await frame();
  await edit(pt, '13C+');
  const carbon = await atom();
  assert.equal(carbon.iso, 13); assert.equal(carbon.charge, 1);
  const original = await doc();
  for (const mode of ['menu', 'shortcut', 'palette']) {
    if (mode === 'menu') {
      await p.mouse.click(...pt, { button: 'right' });
      await p.locator('#popups .mi-label').getByText('元素', { exact: true }).hover();
      await p.locator('#popups .mi-label').getByText('O', { exact: true }).click();
    } else if (mode === 'shortcut') {
      await hover(pt); await key('o');
    } else {
      await tool('原子 O').click(); await p.mouse.click(...pt);
    }
    const x = await atom();
    assert.deepEqual([x.el, x.iso, x.charge, x.hc, x.label], ['O', 0, 1, null, null], mode);
    if (mode === 'menu') {
      const saved = JSON.parse(await save()), first = (saved.drawing || saved).atoms[0];
      assert.equal(first.iso, 0); assert.equal(first.charge, 1);
    }
    await key('Control+z'); assert.deepEqual(JSON.parse(await doc()), JSON.parse(original), mode + ' undo');
  }
  await hover(pt); await key('c');
  const simple = await atom();
  assert.deepEqual([simple.el, simple.iso, simple.charge, simple.hc, !!simple.cshow], ['C', 0, 1, null, false]);
  await edit(pt, 'CH2');
  assert.equal((await atom()).hc, 2);
  await hover(pt); await key('c');
  assert.equal((await atom()).hc, null);
  await edit(pt, 'Me'); assert.ok((await atom()).label);
  await hover(pt); await key('c');
  assert.equal((await atom()).label, null);

  // The preference is applied immediately, with other bindings for the old
  // element still available. Restore through the same real dialog.
  const prefs = async () => { await key('Control+,'); await p.locator('[data-pref=hotkeys]').click(); };
  await prefs();
  const rows = p.locator('.hk-row');
  const pos = await rows.evaluateAll(rs => rs.findIndex(r => r.querySelector('input').value === 'n'));
  assert(pos >= 0);
  await rows.nth(pos).locator('input').nth(1).fill('Si');
  await p.locator('.dialog .dfoot .primary').click(); await frame();
  assert.match(await tool('原子 N').getAttribute('title'), /悬停 W/);
  await p.locator('#palette .all-tools').click();
  const atoms = p.locator('.alltools [role=group][aria-label="原子"]');
  assert.match(await atoms.locator('.mhead').innerText(), /指向原子时/);
  const n = atoms.locator('.mi').filter({ hasText:'氮' });
  assert.equal(await n.locator('.mi-el').innerText(), 'N');
  assert.equal(await n.locator('.mi-key').innerText(), 'W');
  assert.match(await n.getAttribute('title'), /原子 N.*悬停\s*W/);
  assert.match(await n.getAttribute('aria-description'), /悬停\s*W/);
  await key('Escape'); await key('F1');
  assert.match(await p.locator('.dialog .keys').innerText(), /N → Si/);
  await key('Escape'); await hover(pt); await key('n');
  assert.equal((await atom()).el, 'Si');
  await edit(pt, '18O+');
  await prefs();
  await rows.nth(pos).locator('input').nth(1).fill('n');
  await p.locator('.dialog .dfoot .primary').click(); await frame();
  assert.match(await tool('原子 N').getAttribute('title'), /悬停 N/);
  await hover(pt); await key('n');
  const remapped = await atom();
  assert.deepEqual([remapped.el, remapped.charge, remapped.iso], ['N', 1, 0]);
  await prefs(); await p.locator('.dialog .dfoot button').first().click(); await frame();
  assert.match(await tool('原子 N').getAttribute('title'), /悬停 N/);
  await hover(pt); await key('n'); assert.equal((await atom()).el, 'N');

  // Chromium's actual composition state, with physical Enter and Escape
  // events delivered by the browser. This is not a native IME window test.
  const client = await p.context().newCDPSession(p);
  async function compose() {
    const before = await doc();
    await client.send('Input.imeSetComposition', { text: 'ming', selectionStart: 4, selectionEnd: 4 });
    const downloads = [], observe = item => downloads.push(item.suggestedFilename());
    p.on('download', observe);
    for (const chord of ['Control+s', 'Control+Tab', 'Control+w']) {
      await key(chord);
      assert(await label.isVisible(), chord + ' ended composition');
      assert.equal(await doc(), before);
      assert.equal(await p.locator('.dialog').count(), 0);
    }
    p.off('download', observe);
    assert.deepEqual(downloads, []);
    await key('Enter');
    assert(await label.isVisible(), 'Enter consumed an IME candidate');
    assert.equal(await doc(), before);
    await key('Escape');
    assert(await label.isVisible(), 'Escape closed the label during composition');
    await client.send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
  }
  await hover(pt); await key('Enter'); await label.waitFor();
  await compose();
  await label.fill('N'); await key('Enter');

  await tool('方括号').click(); await p.mouse.click(...pt); await frame();
  await tool('选择 / 移动（框选）').click();
  const target = await p.evaluate(() => {
    const g = [...a.doc.graphics.values()].find(t => t.kind === 'bracket'), ed = a.editor;
    const v = ed.toScreen({ x: g.x + g.w / 2, y: g.y + g.h / 4 }), r = ed.svg.getBoundingClientRect();
    return [r.left + v.x, r.top + v.y];
  });
  await hover(target); await key('F2'); await label.waitFor();
  assert.equal((await bounds()).name, '下标');
  await compose(); await client.detach();
  await label.fill('n'); await key('Enter');
  assert.equal(await p.evaluate(() => a.doc.graphics.values().next().value.sub), 'n');

  // Anchor placement against both viewport edges. Panning during the edit
  // should reposition the input without scrolling the canvas container.
  await key('Control+n');
  await key('Control+,'); await p.locator('.pref-appearance input').first().check(); await key('Escape');
  await tool('原子 N').click();
  await p.mouse.move(156, 540);
  await p.keyboard.down('Control'); await p.mouse.wheel(0, -2600); await p.keyboard.up('Control');
  await p.waitForFunction(() => a.editor.zoom > 9);
  await p.mouse.click(156, 540); await hover([156, 540]); await key('F2');
  await label.fill('CO2Me');
  const high = await bounds();
  assert(high.inBounds && high.exposed && !high.clipped && high.px <= 36 && high.name === '原子标签', JSON.stringify(high));
  assert.deepEqual(high.scroll, [0, 0]);
  await shot('tools-16d-label');
  await p.mouse.move(355, 198); await p.mouse.wheel(0, 130);
  await p.waitForFunction(y => document.querySelector('.label-edit').getBoundingClientRect().y < y - 30, high.y);
  assert.deepEqual((await bounds()).scroll, [0, 0]);
  const saved = JSON.parse(await save());
  assert.equal((saved.drawing || saved).atoms[0].label, 'CO2Me');
  assert.equal(await label.count(), 0);
  await key('Control+n');
  const file = (name, value) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(JSON.stringify(value)) });
  await open(file('edge.chemdoc', saved), 1);
  assert.equal((await atom()).label, 'CO2Me');

  // Use the shipped ChemDraw fixture to check cleanup in the live model.
  await key('Control+n');
  await open(path.join(__dirname, 'fixtures', 'chemdraw', 'element-list.cdxml'), 3);
  const q = await p.evaluate(() => {
    const t = [...a.doc.atoms.values()].find(x => x.cdElements), ed = a.editor;
    const v = ed.toScreen(t), r = ed.svg.getBoundingClientRect();
    return { id: t.id, xy: [v.x + r.left, v.y + r.top] };
  });
  await hover(q.xy); await key('o');
  const plain = await p.evaluate(id => a.doc.atoms.get(id), q.id);
  assert.equal(plain.el, 'O'); assert.equal(plain.label, null);
  for (const prop of ['nick', 'cdElements', 'cdAutoH', 'valenceH', 'cshow']) assert(!Object.hasOwn(plain, prop), prop);
  await key('Control+z');
  assert.equal(await p.evaluate(id => a.doc.atoms.get(id).cdElements, q.id), '6 7 8 16');

  // A nickname on one end of a wedge must lose its own attachment when
  // relabelled. The other end, wedge direction and radical must survive.
  await key('Control+n');
  const nick = { atoms: [['C', 0, 0, 0, 0], ['O', 0, 0, 1, 0]], bonds: [[0, 1, 1]] };
  const old = JSON.parse(original);
  old.version = 2;
  const [u, v] = old.atoms;
  Object.assign(u, { iso: 0, label: 'SideA', nick, charge: 0, rad: 1 });
  delete u.cshow;
  Object.assign(v, { label: 'SideB', nick });
  Object.assign(old.bonds[0], { stereo: 'wedge', ends: [[u.id, 1, 2], [v.id, 1, 4]] });
  await open(file('labels.chemdoc', old), 2);
  const left = await p.evaluate(id => {
    const ed = a.editor, v = ed.toScreen(a.doc.atoms.get(id)), r = ed.svg.getBoundingClientRect();
    return [v.x + r.left, v.y + r.top];
  }, u.id);
  const loaded = JSON.parse(await doc());
  assert.deepEqual(loaded.atoms[0].nick, nick);
  assert.deepEqual(loaded.bonds[0].ends, old.bonds[0].ends);
  await hover(left); await key('c');
  const replaced = JSON.parse(await doc()), simpleC = replaced.atoms[0];
  assert.deepEqual([simpleC.el, simpleC.label, simpleC.rad, !!simpleC.nick], ['C', null, 1, false]);
  assert.deepEqual(replaced.atoms[1], loaded.atoms[1]);
  assert.deepEqual(replaced.bonds[0], { ...loaded.bonds[0], ends: [[v.id, 1, 4]] });
  await key('Control+z');
  assert.deepEqual(JSON.parse(await doc()), loaded);

  // Legacy native drawings may retain the provenance of an implicit H
  // imported from CDXML or from an explicit valence in a molfile.
  await key('Control+n');
  const hydrogens = JSON.parse(original);
  hydrogens.version = 2;
  const [sulfur, nitrogen] = hydrogens.atoms;
  Object.assign(sulfur, { el: 'S', iso: 34, charge: 0, hc: 1, valenceH: 1 });
  Object.assign(nitrogen, { el: 'N', iso: 15, charge: 0, hc: 2, cdAutoH: 2 });
  delete sulfur.cshow;
  await open(file('imported-h.chemdoc', hydrogens), 2);
  const points = await p.evaluate(() => {
    const ed = a.editor, r = ed.svg.getBoundingClientRect();
    return [...a.doc.atoms.values()].map(t => {
      const v = ed.toScreen(t);
      return [v.x + r.left, v.y + r.top];
    });
  });
  const hs = JSON.parse(await doc());
  assert.equal(hs.atoms[0].valenceH, 1);
  assert.equal(hs.atoms[1].cdAutoH, 2);
  await tool('原子 S').click(); await p.mouse.click(...points[0]); await frame();
  assert.deepEqual(JSON.parse(await doc()), hs, 'same-element palette click');
  await tool('原子 O').click(); await p.mouse.click(...points[0]); await frame();
  await hover(points[1]); await key('o');
  for (const t of JSON.parse(await doc()).atoms) {
    assert.deepEqual([t.el, t.hc, t.iso, t.valenceH, t.cdAutoH], ['O', null, 0, undefined, undefined]);
  }
  await key('Control+z'); await key('Control+z');
  assert.deepEqual(JSON.parse(await doc()), hs);
  console.log('Drawing palette, tool switching, isotope and charge, IME, label viewport, save and query replacement passed.');
}, { width: 960, height: 600, scale: 1.25, secure: true });
