// Real pointer events on a synthetic canvas. No desktop bridge or network.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname,'..');
const dist = path.join(root, 'frontend/dist');
(async () => {
 const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
 try {
  const context = await browser.newContext({viewport:{width:1200,height:760},locale:'zh-CN'});
  const origin = 'http://opendraw.test';
  await context.route('**/*', async route => {
   const u = new URL(route.request().url());
   if(u.origin!==origin) return route.abort();
   const file=path.resolve(dist,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(!file.startsWith(dist+path.sep)) return route.abort();
   const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.wasm':'application/wasm','.svg':'image/svg+xml'};
   try {await route.fulfill({body:await fs.readFile(file),contentType:type[path.extname(file)] || 'application/octet-stream'});}
   catch {await route.abort();}
  });
  const page=await context.newPage();
  await page.goto(origin); await page.waitForFunction(()=>window.__app?.tabs?.items);
  await page.evaluate(async()=>{const r=await import('./js/rdkit.js');await r.loadRDKit();});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  const Text = await fs.readFile(path.join(root,'examples/aspirin.chemdoc'),'utf8');
  await page.evaluate(Text=>{
    const a=window.__app;
    a.ui.setDesktop(true);
    a.loadFileData({Name:'aspirin.chemdoc',Text});
    a.editor.selectAll();
    a.ui.setInspectorHidden(true,false);
    a.editor.setZoom(1);
  },Text);
  const coverage = await page.evaluate(async()=>{
    const {TEMPLATE_GROUPS}=await import('./js/templates.js');
    const {PRESETS}=await import('./js/styles.js');
    const ui=window.__app.ui;
    const walk=items=>items.flatMap(it=>Array.isArray(it.sub) ? [it.label,...walk(it.sub)] : it.label||[]);
    const desktop=ui.menuDefs();
    const structure=desktop.find(m=>m.label==='结构');
    const menu=desktop.flatMap(m=>walk(m.items));
    const original=ui.embed;
    try {
      ui.embed={};
      menu.push(...walk(ui.menuDefs()[0].items));
    } finally { ui.embed=original; }
    return {
      commands:[...new Set(menu.filter(m=>m!=='（无）' && !m.endsWith('.chemdoc')))],
      palette:ui.paletteDefs().flatMap(g=>g.items.flatMap(i=>i.variants||[i]).map(i=>i.name)),
      templates:TEMPLATE_GROUPS.flatMap(g=>g.items.map(t=>t.name)),
      styles:PRESETS.map(p=>p.name),
      structure:structure.items.map(i=>i.label).filter(Boolean)
    };
  });
  const {structure,...inventory}=coverage;
  const clean=s=>s.replace(/[\s…`*]/g,'');
  const source=clean(await fs.readFile(path.join(dist,'guide/manual.md'),'utf8'));
  const missing=[];
  for (const [group,labels] of Object.entries(inventory)) {
    console.log(group,labels.length);
    for (const label of labels) {
      const needle=group==='palette'?label.replace(/ 原子$/,''):label;
      if(!source.includes(clean(needle))) missing.push(label);
    }
  }
  if(missing.length) console.log('missing',missing);
  const zh='生成中文名称', en='生成英文名称', more='更多命名';
  const sub=['查看离子名称…','查看生化专用名…','命名工作台…'];
  for (const name of [zh,en,...sub]) assert(structure.includes(name),name);
  const item=name=>page.locator('#popups .mi-label').getByText(name,{exact:true});
  const contextClick=async()=>{
    await page.evaluate(()=>{__app.editor.selectAll();__app.ui.refresh()});
    await page.mouse.click(769,120,{button:'right'});
    await item(more).waitFor();
    for(const label of [zh,en,more]) assert(await item(label).isVisible());
    for(const label of sub) assert.equal(await item(label).count(),0);
  };
  await contextClick();
  await item(more).hover();
  await item(sub[0]).waitFor();
  for(const label of sub) assert(await item(label).isVisible());
  await item(sub[2]).click();
  await page.locator('.nw-dialog').waitFor();
  await page.keyboard.press('Escape');
  for(const [label,lang] of [[zh,'zh'],[en,'en']]){
    await contextClick();
    await item(label).click();
    await page.waitForFunction(lang=>[...__app.doc.texts.values()].some(t=>t.gen?.lang===lang),lang);
  }
  const contents=()=>page.evaluate(()=>[...__app.doc.texts.values()].map(t=>t.text));
  const before=await contents();
  assert.equal(before.length,2);
  await page.getByText('帮助',{exact:true}).first().click();
  await item('图文使用手册…').click();
  const guide=page.locator('.od-guide');
  await guide.locator('article:visible').waitFor();
  const search=guide.locator('input');
  await search.fill('更多命名');
  assert.match(await guide.locator('article:visible h2').innerText(),/右键/);
  const jumpBack=guide.getByRole('button',{name:'返回',exact:true});
  const links=await guide.locator('article a').evaluateAll(nodes=>nodes.map(a=>[a.hash,document.querySelectorAll(a.hash).length]));
  assert(links.length>=16 && links.every(([,count])=>count===1));
  for(const [target] of links) assert(source.includes('id="'+target.slice(1)+'"'),target);
  await guide.locator('article:visible a[href="#guide-27"]').click();
  assert.equal(await search.inputValue(),'');
  assert(await guide.locator('#guide-27').isVisible());
  await jumpBack.click();
  assert.equal(await search.inputValue(),'更多命名');
  assert(await guide.locator('#guide-03').isVisible());
  assert(await jumpBack.isHidden());
  await guide.locator('article:visible figure button').first().click();
  await guide.locator('.od-zoom').waitFor();
  await guide.locator('.od-zoom img').click();
  assert(await guide.locator('.od-zoom .od-full').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await guide.locator('.od-zoom').count(),0);
  assert.equal(await guide.count(),1);
  await guide.locator('article:visible figure button').first().click();
  await guide.locator('.od-zoom > div').click({position:{x:3,y:3}});
  await page.keyboard.press('Escape');
  assert.equal(await guide.locator('.od-zoom').count(),0);
  assert.equal(await guide.count(),1);
  await search.fill('XYZnotfound');
  assert.equal(await guide.locator('article:visible').count(),0);
  await search.press('Escape');
  const counts=await guide.evaluate(async el=>{
    const pics=Array.from(el.querySelectorAll('img'));
    await Promise.all(pics.map(pic=>pic.decode()));
    return [el.querySelectorAll('article').length,pics.length];
  });
  console.log('chapters, screenshots',counts);
  assert.equal(counts[1],(await fs.readdir(path.join(dist,'guide/figs'))).length);
  assert(counts[0]>=41);
  // Stub only the desktop text bridge. Never write to the tester's clipboard.
  await page.evaluate(()=>{
    window.copies=[];
    window.go={main:{App:{CopyToClipboard:async({Text})=>{window.copies.push(Text)}}}};
  });
  for(const [query,n] of [['OPENDRAW_SPIN_MULTIPLICITY',8],['opendraw_name_batch',4]]) {
    await search.fill(query);
    const fields=guide.locator('article:visible .od-identifier');
    assert.equal(await fields.count(),n);
    for(let i=0;i<n;i++){
      const row=fields.nth(i);
      const value=await row.locator('code').innerText();
      await row.locator('.od-copy').click();
      assert.equal(await page.evaluate(()=>window.copies.at(-1)),value);
      assert.equal(await guide.locator('.od-notice').innerText(),'已复制 '+value);
    }
  }
  assert.equal(await page.evaluate(()=>new Set(window.copies).size),12);
  await page.evaluate(()=>{window.go.main.App.CopyToClipboard=async()=>{throw Error('Unavailable')}});
  const first=guide.locator('article:visible .od-identifier').first();
  await first.locator('button').click();
  assert.match(await guide.locator('.od-notice').innerText(),/手动复制/);
  assert.equal(await page.evaluate(()=>String(getSelection())),await first.locator('code').innerText());
  await page.evaluate(()=>{delete window.go});
  await search.fill('');
  await guide.getByText('下一节',{exact:true}).click();
  assert.match(await guide.locator('article:visible h2').innerText(),/苯甲醚/);
  await page.keyboard.press('Escape');
  assert.equal(await guide.count(),0);
  assert.deepEqual(await contents(),before);
  assert.deepEqual(errors,[]);
  assert.deepEqual(missing,[]);
  console.log('manual and context menu OK');
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
