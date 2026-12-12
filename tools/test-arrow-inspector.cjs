// Exercise the actual inspector in a temporary Chrome profile with local assets only.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dist = path.resolve(__dirname, '../frontend/dist');
const origin = 'http://opendraw.test';

async function exercise(page, width, failures) {
  const panel = page.locator('#inspector');
  const button = name => panel.getByRole('button', {name,exact:true});
  const above = button('上方条件'), below = button('下方条件');
  const kind = panel.locator('select:has(option[value=fishhook])');
  const caption = page.getByRole('textbox',{name:'编辑文字',exact:true});
  const arrowId = await page.evaluate(async w => {
    const { Doc } = await import('./js/model.js');
    const app = window.__app, doc = new Doc();
    const arrow = doc.addArrow(-60,0,60,0);
    app.settings.inspectorWidth = w;
    app.ui.applyInspectorWidth();
    app.replaceDoc(doc);
    app.editor.setTool({kind:'select'});
    app.editor.fit();
    app.editor.render();
    return arrow.id;
  },width);
  const selectArrow = async () => {
    const {x,y} = await page.evaluate(() => {
      const ed = window.__app.editor, rect = ed.svg.getBoundingClientRect();
      const p = ed.toScreen({x:0,y:0});
      return {x:rect.left+p.x,y:rect.top+p.y};
    });
    await page.mouse.click(x,y);
    await above.waitFor();
  };
  await selectArrow();
  assert.equal(await kind.inputValue(),'arrow');
  const box = locator => locator.evaluate(el => {
    const {left,right,top,width,height} = el.getBoundingClientRect();
    return {left,right,top,width,height,overflow:el.scrollWidth>el.clientWidth || el.scrollHeight>el.clientHeight};
  });
  const [bounds,left,right] = await Promise.all([panel,above,below].map(box));
  await page.mouse.move(1,1);
  const colors = await panel.evaluate(el => [...el.querySelectorAll(
    '.ins-name,.arrow-reverse,.arrow-reverse svg,.arrow-kind svg:first-child,.arrow-kind select,.arrow-conditions button,.arrow-conditions svg'
  )].map(n=>getComputedStyle(n).color));
  assert.equal(colors.length,9);
  assert.equal(new Set(colors).size,1,'Arrow actions should match the heading when idle');
  assert.equal(bounds.width,width);
  const aligned = left.width>0 && left.right<=right.left && Math.abs(left.top-right.top)<1 &&
    Math.abs(left.width-right.width)<1 && Math.abs(left.height-right.height)<1 &&
    left.left>=bounds.left && right.right<=bounds.right && !left.overflow && !right.overflow;
  // Continue exercising the controls even when the layout check fails.
  if (!aligned || await panel.evaluate(el => el.scrollWidth>el.clientWidth)) {
    failures.push(width+' px: expected two equal-width buttons on one row without overflow: '+JSON.stringify({bounds,left,right}));
  }

  const state = () => page.evaluate(id => {
    const {doc} = window.__app, {kind,x1,y1,x2,y2,curv} = doc.arrows.get(id);
    const captions = [...doc.texts.values()].map(t => [t.text,t.arrowAnchor?.id,t.arrowAnchor?.side,Math.sign(t.y)]);
    return {kind,ends:[x1,y1,x2,y2],curv:curv===0 ? 0 : curv,captions};
  },arrowId);
  const expected = [];
  for (const [control,value,side,y] of [[above,'NaOH','above',-1],[below,'25 °C','below',1]]) {
    await control.click();
    assert.ok(await caption.evaluate(el => el===document.activeElement));
    await page.keyboard.insertText(value);
    await caption.press('Control+Enter');
    await caption.waitFor({state:'hidden'});
    expected.push([value,arrowId,side,y]);
    assert.deepEqual((await state()).captions,expected);
  }
  const before = await state();
  await button('调转方向').click();
  assert.deepEqual(await state(),{...before,ends:[60,0,-60,0]});
  await page.keyboard.press('Control+z');
  assert.deepEqual(await state(),before);
  await selectArrow();
  await kind.selectOption('fishhook');
  const slider = panel.getByRole('slider',{name:'弯曲程度'});
  await slider.waitFor();
  assert.ok(!await above.isVisible() && !await below.isVisible());
  const hook = await state();
  assert.equal(hook.kind,'fishhook');
  await slider.press('ArrowRight');
  const changed = (await state()).curv;
  assert.ok(changed>hook.curv);
  assert.equal(changed,Number(await slider.inputValue()));
  await button('反转弯曲方向').click();
  assert.equal((await state()).curv,-changed);

  const misaligned = await page.evaluate(async () => {
    const { Doc } = await import('./js/model.js');
    const a = window.__app, d = new Doc(), e = a.editor, issues = [];
    const c = d.addAtom(0,0), o = d.addAtom(14,0,{el:'O'});
    const bond = d.addBond(c.id,o.id,{order:2}), t = d.addText(0,40,'EtOH');
    d.addArrow(0,80,60,80);
    a.replaceDoc(d);
    for (const [key,obj,count] of [['atoms',o,1],['bonds',bond,4],['texts',t,1],['all',null,1]]) {
      e.clearSelection(false);
      if (obj) e.sel[key].add(obj.id);
      else e.selectAll();
      e.selectionChanged();
      a.ui.refresh();
      await new Promise(requestAnimationFrame);
      const groups = document.querySelectorAll(key==='all'?'#inspector .seg.tools':'#inspector .field .seg:not(:has(input))');
      const visible = [...groups].filter(g=>g.offsetWidth);
      if(visible.length<count) issues.push(key+' missing groups');
      for(const g of visible) {
        const buttons = [...g.querySelectorAll('button')];
        if (new Set(buttons.map(b=>b.offsetTop)).size>1 || g.scrollWidth>g.clientWidth+1 ||
            buttons.some(b=>b.scrollWidth>b.clientWidth+1 || b.scrollHeight>b.clientHeight+1))
          issues.push(key+' wrapping or overflow: '+g.textContent);
      }
    }
    return issues;
  });
  assert.deepEqual(misaligned,[]);
}

async function checkMenus(page) {
  await page.setViewportSize({width:820,height:640});
  const filename='sample-'+'phenyl'.repeat(20)+'.chemdoc';
  await page.locator('.qmore').click();
  const menus=page.locator('#popups > .menu');
  const inside=menu=>menu.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight && el.scrollWidth<=el.clientWidth+1;
  });
  assert(await inside(menus.first()));
  await page.keyboard.press('Escape');
  // The browser startup probe may finish asynchronously and clear desktop mode.
  // Build the desktop-only menu in the same task as the synthetic recent list.
  await page.evaluate(name=>{
    __app.ui.setDesktop(true);
    __app.settings.recent=[name];
    document.querySelector('#menubar button').click();
  },filename);
  await page.locator('#popups').getByText('最近打开',{exact:true}).hover();
  await menus.nth(1).waitFor();
  assert(await inside(menus.nth(1)));
  const full=menus.nth(1).getByRole('menuitem',{name:filename});
  assert.equal(await full.getAttribute('title'),filename);
  assert(await full.locator('.mi-label').evaluate(el=>el.scrollWidth>el.clientWidth && getComputedStyle(el).textOverflow==='ellipsis'));
}

(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
  try {
    const ctx = await browser.newContext({locale:'zh-CN'});
    await ctx.route('**/*',async route => {
      const url = new URL(route.request().url());
      const file = path.resolve(dist,'.'+(url.pathname==='/'?'/index.html':url.pathname));
      if (url.origin!==origin || !file.startsWith(dist+path.sep)) return route.abort();
      const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.wasm':'application/wasm','.svg':'image/svg+xml'};
      try { await route.fulfill({body:await fs.readFile(file),contentType:types[path.extname(file)] || 'application/octet-stream'}); }
      catch { await route.abort(); }
    });
    const page = await ctx.newPage(), failures = [];
    page.on('pageerror',e=>failures.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(origin);
    await page.waitForFunction(() => window.__app?.tabs?.items);
    await page.evaluate(() => document.fonts.ready.then(()=>true));
    // A narrow inspector can also be used above the compact-window breakpoint.
    for (const [width,w,h] of [[240,820,640],[296,1024,720],[240,1280,800],[296,1280,800],[400,1280,800],[560,1600,900]]) {
      await page.setViewportSize({width:w,height:h});
      try {
        await exercise(page,width,failures);
        console.log(width+' px in '+w+'x'+h+': arrow editing, direction, undo and curvature passed');
      } catch (e) { failures.push(width+' px in '+w+'x'+h+': '+e.stack); }
    }
    await checkMenus(page);
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('Passed arrow inspector layout and interactions at all widths.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
