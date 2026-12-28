const manual=require('./manual-assets.cjs');
// Render the ten A4 manuals from the same offline file as the desktop packages.
// Requires Playwright, Chrome and Windows UI fonts. Do not enable URL headers.
const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const {checkPictures}=manual;

async function main() {
  const [source, output] = process.argv.slice(2);
  assert(source && output, 'node tools/print-manual.cjs OpenDraw-Manual.html output-folder');
  const url = pathToFileURL(path.resolve(source)).href;
  const { languages } = await import('../frontend/dist/js/i18n.js');
  const codes = Object.keys(languages);
  const browser = await chromium.launch({channel:'chrome', headless:true, chromiumSandbox:true});
  try {
    const page = await browser.newPage({offline:true, viewport:{width:673, height:1009}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => {
      if (r.url() !== url && !r.url().startsWith('data:')) errors.push('External resource');
    });
    await page.goto(url);
    await page.emulateMedia({media:'print'});
    assert.deepEqual(await page.locator('.od-languages option').evaluateAll(ns => ns.map(n => n.value)),codes);
    await mkdir(output,{recursive:true});
    for (const lang of codes) {
      await page.locator('.od-languages').evaluate((menu, code) => {
        menu.value = code;
        menu.dispatchEvent(new Event('change',{bubbles:true}));
      }, lang);
      assert.equal(await page.locator('html').getAttribute('lang'),lang);
      await checkPictures(page,lang,true);
      const layout = await page.evaluate(async () => {
        await document.fonts.ready;
        const chapters = [...document.querySelectorAll('article')];
        const targets = [...document.querySelectorAll('.od-contents a')].map(a => a.hash);
        const sheets = [...document.querySelectorAll('.od-directory'), ...chapters];
        const overflow = sheets.filter(el => el.scrollWidth > el.clientWidth+2 ||
          el.scrollHeight > 1009 || [...el.querySelectorAll('td,th,li,figcaption,p,pre')].some(n =>
            n.scrollWidth > n.clientWidth+2));
        return {chapters:chapters.map(a => '#'+a.id),targets, sheets:sheets.length,
          overflow:overflow.map(el => el.id || 'index'), version:document.title.match(/\d+\.\d+\.\d+/)?.[0]};
      });
      assert.deepEqual(layout.overflow,[],lang+' A4 layout');
      assert.deepEqual(layout.targets,layout.chapters);
      assert.equal(layout.chapters.length,manual.chapters);
      assert.equal(layout.sheets,manual.pages);
      assert.deepEqual(errors,[]);
      const pdf = await page.pdf({printBackground:true, preferCSSPageSize:true, outline:true, tagged:true});
      const text = pdf.toString('latin1');
      assert.equal((text.match(/\/Type\s*\/Page\b/g) || []).length,layout.sheets,lang+' pages');
      assert(!/file:\/\/|\/URI\s*\(/i.test(text),lang+' nonlocal links');
      assert(layout.version);
      await writeFile(path.join(output,'OpenDraw-'+layout.version+'-Manual-'+lang+'.pdf'),pdf,{flag:'wx'});
      console.log(lang,layout.sheets,'pages,',layout.targets.length,'links checked in index');
    }
  } finally {
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
