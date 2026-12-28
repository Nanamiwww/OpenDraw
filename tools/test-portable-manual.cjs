const manual=require('./manual-assets.cjs');
// Run against the self-contained HTML made by tools/build-manual.mjs.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {checkPictures}=manual;
(async () => {
  const file = pathToFileURL(path.resolve(process.argv[2] || 'OpenDraw-Manual.html')).href;
  const browser = await chromium.launch({channel:'chrome',chromiumSandbox:true});
  try {
    const p = await browser.newPage({locale:'zh-CN',offline:true,viewport:{width:1280,height:850}});
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(r.url()!==file && !r.url().startsWith('data:'))errors.push(r.url().slice(0,128));});
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,128));});
    await p.goto(file);
    const menu=p.locator('select.od-languages');
    assert.deepEqual(errors,[]);
    assert.equal(await menu.count(),1);
    const langs=await menu.locator('option').evaluateAll(a=>a.map(i=>i.value));
    assert.deepEqual(langs.slice().sort(),['de','en','es','fr','ja','ko','pt','ru','zh-CN','zh-TW']);
    // Chapter IDs survive additions and reordering. Exercise the visible index
    // and verify both the destination and its retention on a language switch.
    const selectNmr = async () => {
      await p.locator('input[type=search]').fill('');
      const index = await p.locator('article').evaluateAll(rows=>rows.findIndex(e=>e.id==='guide-49'));
      assert(index>=0,'NMR chapter');
      await p.locator('.od-index button').nth(index).click();
      assert.equal(await p.locator('article:visible').getAttribute('id'),'guide-49');
    };
    await selectNmr();
    for(const lang of langs.slice(1).concat(langs[0])) {
      await menu.selectOption(lang);
      assert.equal(await p.locator('html').getAttribute('lang'),lang);
      assert.equal(await p.locator('article:visible').getAttribute('id'),'guide-49');
      assert.equal(await p.locator('article').count(),manual.chapters);
      await checkPictures(p,lang,true);
      assert.equal(await p.locator('aside.od-warning[role=note]').count(),manual.warnings);
      assert.equal(await p.locator('aside.od-note,aside.od-tip').count(),manual.notes);
      assert(await p.locator('#guide-52 em').count()>0);
      assert.equal(await p.locator('article').evaluateAll(els=>els.some(e=>/\[!(?:TIP|NOTE|WARNING)\]/.test(e.textContent))),false);
      await p.locator('article:visible figure button').first().click();
      const full=p.locator('.od-zoom img');
      await full.click();assert.equal(await full.getAttribute('aria-pressed'),'true');
      await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');
      assert(await full.evaluate(el=>el===document.activeElement));
      await p.keyboard.press('Space');assert.equal(await full.getAttribute('aria-pressed'),'false');
      await p.keyboard.press('Enter');assert(await full.evaluate(el=>el.classList.contains('od-full')));
      await p.keyboard.press('Escape');
      assert.equal(await p.locator('.od-zoom').count(),0);
      for(const width of [1280,768,375]){
        await p.setViewportSize({width,height:780});
        const fail=await p.evaluate(()=>{
          const bad=[];
          for(const b of document.querySelectorAll('.od-index button')){
            b.click();
            const a=document.querySelector('article:not([hidden])');
            if(!a || a.scrollWidth>a.clientWidth+2)bad.push([a?.id,a?.scrollWidth,a?.clientWidth]);
          }
          for(const el of document.querySelectorAll('.od-panel,nav,.od-controls,.od-index,.od-pages')){
            if(el.scrollWidth>el.clientWidth+2||el.clientHeight<20)bad.push([el.tagName,el.className,el.clientWidth,el.scrollWidth,el.clientHeight]);
          }
          return bad;
        });
        assert.deepEqual(fail,[],lang+' '+width+' '+JSON.stringify(fail));
      }
      await p.locator('.od-index button').first().click();
      await p.locator('article:visible a[href="#guide-105"]').first().click();
      assert.equal(await p.locator('article:visible').getAttribute('id'),'guide-105');
      await p.locator('input[type=search]').fill('474');
      assert.equal(await p.locator('article:visible').getAttribute('id'),'guide-50');
      const labels=lang==='zh-CN'?null:(await import(pathToFileURL(path.resolve(__dirname,'../frontend/dist/locales',lang+'.js')).href)).default;
      for (const [name,id] of [['设置旋转中心',120],['重置旋转中心',120],['重复旋转',120],['椅式环己烷（左高）',10],['椅式环己烷（右高）',10]]) {
        const query=labels?labels[name]:name;
        assert(query,lang+' '+name);
        await p.locator('input[type=search]').fill(query);
        assert.equal(await p.locator('article:visible').getAttribute('id'),'guide-'+id,lang+' '+query);
      }
      await selectNmr();
      console.log(lang+' offline manual: '+manual.chapters+' chapters, '+manual.figures+' figures, desktop and mobile layout, search, zoom and language switch OK');
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
