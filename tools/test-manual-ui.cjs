const manual=require('./manual-assets.cjs');
const assert=require('node:assert/strict');
const {checkPictures}=manual;
const languages=['zh-CN','zh-TW','en','ja','ko','de','fr','es','pt','ru'];
require('./browser-local.cjs')(async({p,frame})=>{
  for (const id of process.argv.length>2 ? process.argv.slice(2) : languages) {
    await p.setViewportSize({width:1280,height:830});
    await p.locator('#menubar button').nth(2).click();
    await p.getByText(/Language…$/i).first().click();
    await p.locator('[data-locale="'+id+'"]').click();
    await p.waitForFunction(code=>document.documentElement.lang===code&&!a.ui.modal,id);
    await p.evaluate(async()=>await a.ui.showManual());
    const guide=p.locator('.od-guide');
    await guide.locator('article').first().waitFor();
    assert.equal(await guide.locator('.od-index button').count(),manual.chapters,id);
    await checkPictures(guide,id);
    const scientificText=await guide.evaluate(g=>{
      const figures=[...g.querySelectorAll('figure')].filter(f=>/\bm\/z\b/.test(f.querySelector('img').alt));
      return {
        captions:figures.length,
        intact:figures.every(f=>f.querySelector('figcaption em')?.textContent==='m/z' &&
          [...f.querySelectorAll('figcaption > span')].map(e=>e.textContent).join('　')===f.querySelector('img').alt),
        subs:[...g.querySelectorAll('#guide-88 .od-token sub')].map(e=>e.textContent)
      };
    });
    assert.equal(scientificText.captions,['zh-CN','zh-TW'].includes(id)?1:2,id+' mass spectrum captions');
    assert(scientificText.intact,id+' caption text and italics');
    assert.deepEqual(scientificText.subs,['SV','q'],id+' quenching symbols');
      assert.equal(await guide.locator('aside.od-warning[role=note]').count(),manual.warnings);
      assert.equal(await guide.locator('aside.od-note,aside.od-tip').count(),manual.notes);
      assert(await guide.locator('#guide-52 em').count()>0);
      assert.equal(await guide.locator('article').evaluateAll(els=>els.some(e=>/\[!(?:TIP|NOTE|WARNING)\]/.test(e.textContent))),false);
    for(const width of [1280,835,690]){
      await p.setViewportSize({width,height:760});await frame();
      const bad=await guide.evaluate(g=>{
        const fail=[];
        for(const button of g.querySelectorAll('.od-index button')){
          button.click();const a=g.querySelector('article:not([hidden])');
          if(!a||a.scrollWidth>a.clientWidth+2||!a.querySelector('p,li,td'))fail.push([a?.id,a?.clientWidth,a?.scrollWidth]);
        }
        for(const e of g.querySelectorAll('.od-controls,.od-index,nav,.od-panel'))
          if(e.scrollWidth>e.clientWidth+3)fail.push([e.className,e.clientWidth,e.scrollWidth]);
        return fail;
      });
      assert.deepEqual(bad,[],id+' '+width+' '+JSON.stringify(bad));
    }
    assert.equal(await guide.locator('.od-index section').count(),12);
    await guide.locator('.od-index button').nth(5).click();
    assert.equal(await guide.locator('article:visible').getAttribute('id'),'guide-53');
    assert.equal(await guide.locator('article:visible header b').innerText(),'06');
    const find=guide.locator('input[type=search]');
    for(const [term,section] of [['carbon-skeleton.png',75],['153.054621',70],['simulated-titration.tsv',73]]){
      await find.fill(term);
      assert.equal(await guide.locator('article:visible').getAttribute('id'),'guide-'+section,id+' '+term);
    }
    await find.fill('474');
    assert.equal(await guide.locator('article:visible').getAttribute('id'),'guide-50');
    const trigger=guide.locator('article:visible figure button').first();
    await trigger.click();
    const picture=guide.locator('.od-zoom img[role=button]'),closeImage=guide.locator('.od-zoom > button');
    await picture.waitFor();await p.keyboard.press('Tab');
    assert(await picture.evaluate(el=>el===document.activeElement));
    await p.keyboard.press('Enter');assert.equal(await picture.getAttribute('aria-pressed'),'true');
    assert(await picture.evaluate(el=>el.classList.contains('od-full')));
    await p.keyboard.press('Space');assert.equal(await picture.getAttribute('aria-pressed'),'false');
    await p.keyboard.press('Shift+Tab');assert(await closeImage.evaluate(el=>el===document.activeElement));
    await p.keyboard.press('Escape');assert(await trigger.evaluate(el=>el===document.activeElement));
    assert(!await guide.locator('.od-zoom').count());
    await find.fill('');await guide.locator('.od-index button').first().click();
    await guide.locator('article:visible a[href="#guide-104"]').first().click();
    assert.equal(await guide.locator('article:visible').getAttribute('id'),'guide-104');
    assert.match(await guide.locator('article:visible pre').innerText(),/H -0.24 0.92 0/);
    await guide.locator('.od-controls button').first().click();
    assert.equal(await guide.locator('article:visible').getAttribute('id'),'guide-01');
    const link=guide.locator('article:visible a[href="#guide-49"]');
    await link.first().click();assert.equal(await guide.locator('article:visible').getAttribute('id'),'guide-49');
    await guide.locator('.od-controls button').first().click();
    assert.equal(await guide.locator('article:visible').getAttribute('id'),'guide-01');
    await p.locator('.manual-dialog .dfoot button').last().click();
    console.log(id+' guide: '+manual.chapters+' chapters, '+manual.figures+' images, three widths, search, zoom and navigation passed.');
  }
},{scale:1});
