// node tools/test-manual-single.cjs
// Build from source, not a release folder. Uses temporary HTML only, with
// an offline Chrome context and a non-default browser locale.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const manual = require('./manual-assets.cjs');

const builder = path.join(__dirname, 'build-manual.mjs');
const source = path.resolve(__dirname, '../frontend/dist/guide');
const sha = (data, format='hex') => createHash('sha256').update(data).digest(format);
const read = file => fs.readFileSync(file,'utf8').replace(/\r\n?/g,'\n');
const languages = ['zh-CN','zh-TW','en','ja','ko','de','fr','es','pt','ru'];
const sorted = values => [...values].sort();

function build(dir,args,invalid=false) {
  const r = spawnSync(process.execPath,[builder,...args],{cwd:dir,windowsHide:true,encoding:'utf8',timeout:120000});
  if (r.error) throw r.error;
  assert.equal(r.signal,null);
  if (!invalid) return assert.equal(r.status,0,r.stderr);
  assert.notEqual(r.status,0,'accepted '+JSON.stringify(args));
  assert.match(r.stderr,/Usage: node tools\/build-manual\.mjs/);
}

function badArguments(dir) {
  const target = path.join(dir,'保留 existing.html');
  fs.writeFileSync(target,'unchanged',{flag:'wx'});
  const cases = [
    ['--lang=en'],[target,'--lang'],[target,'--lang='],[target,'--lang=unknown'],
    [target,'--lang=zh-cn'],[target,'--lang=constructor'],[target,'--lang=__proto__'],
    [target,'--lang=../en'],[target,'en'],[target,'--lang=en','--lang=de'],
  ];
  for (const args of cases) {
    build(dir,args,true);
    assert.equal(read(target),'unchanged','bad arguments modified a file');
    assert.deepEqual(fs.readdirSync(dir),[path.basename(target)]);
  }
  fs.unlinkSync(target);
  return cases.length;
}

// Check the embedded data as well as visible output. A hidden language menu
// alone must not make a full manual count as a single-language edition.
function inspect(file,codes) {
  const html = fs.readFileSync(file,'utf8');
  const start = html.indexOf('<script>'), end = html.indexOf('</script>');
  assert(start>0 && end>start && html.lastIndexOf('<script>')===start);
  const script = html.slice(start+8,end);
  const policies = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g)];
  assert.equal(policies.length,1);
  assert.deepEqual(sorted(policies[0][1].split(';').map(s=>s.trim()).filter(Boolean)), sorted([
    "default-src 'none'", "script-src 'sha256-"+sha(script,'base64')+"'",
    "style-src 'unsafe-inline'",'img-src data:',"base-uri 'none'","form-action 'none'",
  ]),'CSP or script hash mismatch');
  assert.equal(html.match(/<html lang="([^"]+)"/)?.[1],codes.length===1?codes[0]:'zh-CN');
  const at = script.lastIndexOf('({"languages":');
  assert(at>0 && script.endsWith(');'),'missing inline manual data');
  const data = JSON.parse(script.slice(at+1,-2));
  for (const group of ['books','languages','strings'])
    assert.deepEqual(sorted(Object.keys(data[group])),sorted(codes),group);
  const assets = new Set();
  const books = {};
  for (const code of codes) {
    const md = read(path.join(source,(code==='zh-CN'?'manual':code)+'.md'));
    assert.equal(sha(data.books[code]),sha(md),code+' source text');
    const names = [...md.matchAll(/^!\[.+?\]\((figs\/[^)]+\.webp)\)/gm)].map(m=>m[1]);
    assert.equal(names.length,manual.figures);
    names.forEach(f=>assets.add(f));
    const chapters = [...md.matchAll(/^<a id="(guide-\d+)"><\/a>$/gm)].map(m=>m[1]);
    assert.equal(new Set(chapters).size,manual.chapters);
    books[code] = {title:md.split('\n',1)[0].slice(2), chapters,
      label:data.languages[code], strings:data.strings[code]};
  }
  assert.deepEqual(sorted(Object.keys(data.images)),sorted(assets),'extra or missing images');
  assert.equal(assets.size,manual.shared.size+codes.length*manual.screenshots);
  return books;
}

async function open(browser,file) {
  const url = pathToFileURL(file).href;
  const page = await browser.newPage({offline:true,locale:'fr-FR',serviceWorkers:'block',viewport:{width:1152,height:820}});
  const errors = [];
  let navigations = 0;
  page.setDefaultTimeout(30000);
  page.on('request',r=>{
    if (r.url()===url && r.isNavigationRequest()) navigations++;
    else if (!r.url().startsWith('data:')) errors.push('Unexpected request '+r.url().slice(0,100));
  });
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text().slice(0,160));});
  await page.addInitScript(()=>{
    window.violations = [];
    document.addEventListener('securitypolicyviolation',e=>window.violations.push(e.violatedDirective));
  });
  await page.goto(url,{timeout:90000});
  assert.equal(page.url(),url);
  return {page, finish:async()=>{
    assert.deepEqual(await page.evaluate(()=>window.violations),[]);
    assert.deepEqual(errors,[]);
    assert.equal(navigations,1);
    await page.close();
  }};
}

async function interactive(page,book,lang) {
  assert.equal(await page.locator('html').getAttribute('lang'),lang);
  assert.equal(await page.title(),book.title);
  assert.equal(await page.locator('.od-guide nav strong').textContent(),book.title);
  const search = page.locator('input[type=search]');
  assert.equal(await search.getAttribute('aria-label'),book.strings['搜索手册']);
  assert.equal(await search.getAttribute('placeholder'),book.strings['搜索手册']);
  await manual.checkPictures(page,lang,true);
  const index = page.locator('.od-index button');
  const current = () => page.locator('article:visible').getAttribute('id');
  assert.equal(await index.count(),manual.chapters);
  assert.equal(await page.locator('aside.od-warning[role=note]').count(),manual.warnings);
  assert.equal(await page.locator('aside.od-note,aside.od-tip').count(),manual.notes);
  const chapters = await page.locator('article').evaluateAll(nodes=>nodes.map(a=>({
    id:a.id, text:a.textContent,
    refs:[...a.querySelectorAll('a')].map(link=>[link.textContent,link.hash]),
    figures:[...a.querySelectorAll('img')].map(img=>[img.dataset.figure,img.alt,img.naturalWidth,img.naturalHeight]),
  })));
  assert.deepEqual(chapters.map(a=>a.id),book.chapters);
  for (const a of chapters) {
    assert(a.text.length>50,lang+' '+a.id+' body');
    for (const [,hash] of a.refs) assert(book.chapters.includes(hash.slice(1)),a.id+' '+hash);
  }
  await index.first().click();
  await page.locator('article:visible a[href="#guide-105"]').first().click();
  assert.equal(await current(),'guide-105');
  await page.locator('.od-controls button').first().click();
  assert.equal(await current(),book.chapters[0]);
  await search.fill('OpenDraw-not-in-this-manual-0000');
  assert.equal(await page.locator('article:visible').count(),0);
  await search.fill('CUCL4.xyz');
  assert.equal(await current(),'guide-109');
  await search.fill('Gaussian');
  const firstMatch=await current();
  await search.press('Enter');
  assert.notEqual(await current(),firstMatch,lang+' next match');
  await search.press('Shift+Enter');
  assert.equal(await current(),firstMatch);
  await search.press('Escape');
  assert.equal(await search.inputValue(),'');
  assert.equal(await page.locator('.od-index button:not([hidden])').count(),manual.chapters);
  await index.nth(book.chapters.indexOf('guide-107')).click();
  assert.equal(await current(),'guide-107');
  const trigger = page.locator('article:visible figure button').first();
  await trigger.click();
  const zoom = page.locator('.od-zoom[role=dialog] img');
  assert.equal(await zoom.getAttribute('data-figure'),'guide-mo-esp');
  await zoom.click();
  assert(await zoom.evaluate(el=>el.classList.contains('od-full')));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.od-zoom').count(),0);
  assert(await trigger.evaluate(el=>document.activeElement===el));
  return sha(JSON.stringify(chapters));
}

async function printLayout(page,lang,book,overflows) {
  await page.setViewportSize({width:673,height:1009});
  await page.emulateMedia({media:'print'});
  const layout = await page.evaluate(async()=>{
    await document.fonts.ready;
    const chapters = [...document.querySelectorAll('article')];
    const index = [...document.querySelectorAll('.od-directory')];
    const sheets = [...index,...chapters];
    const overflow = sheets.filter(el=>el.scrollWidth>el.clientWidth+2 || el.scrollHeight>1009 ||
      [...el.querySelectorAll('td,th,li,figcaption,p,pre')].some(n=>n.scrollWidth>n.clientWidth+2));
    return {
      order:chapters.map(a=>a.id),
      targets:[...document.querySelectorAll('.od-contents a')].map(a=>a.hash.slice(1)),
      heights:sheets.map(el=>el.scrollHeight), index:index.length,
      overflow:overflow.map(el=>[el.id||'contents',el.scrollWidth,el.scrollHeight]),
    };
  });
  assert.deepEqual(layout.order,book.chapters);
  assert.deepEqual(layout.targets,book.chapters);
  assert.equal(layout.index,manual.contentsPages);
  assert.equal(layout.heights.length,manual.pages);
  assert(layout.heights.every(h=>h>0),lang+' hidden page in print mode');
  if (layout.overflow.length) overflows.push([lang,...layout.overflow]);
  await page.emulateMedia({media:'screen'});
  await page.setViewportSize({width:1152,height:820});
  return layout.heights;
}

async function run(dir) {
  const {languages:labels} = await import('../frontend/dist/js/i18n.js');
  assert.deepEqual(sorted(Object.keys(labels)),sorted(languages));
  const invalid = badArguments(dir);
  build(dir,[]);
  const full = path.join(dir,'OpenDraw-Manual.html');
  const books = inspect(full,languages);
  const bytes = fs.statSync(full).size;
  const browser = await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
  const overflow = [],expected = {};
  try {
    const multi = await open(browser,full);
    const menu = multi.page.locator('select.od-languages');
    assert.equal(await menu.count(),1);
    assert.equal(await menu.inputValue(),'zh-CN');
    assert.deepEqual(await menu.locator('option').evaluateAll(a=>a.map(i=>[i.value,i.textContent])),Object.entries(labels));
    for (const code of languages) {
      const dict=code==='zh-CN'?{}:(await import('../frontend/dist/locales/'+code+'.js')).default;
      assert.equal(books[code].label,labels[code]);
      for (const [key,value] of Object.entries(books[code].strings))
        assert.equal(value,dict[key]??key,code+' '+key);
      await menu.selectOption(code);
      const digest = await interactive(multi.page,books[code],code);
      const heights = await printLayout(multi.page,'full '+code,books[code],overflow);
      expected[code]={digest,heights};
    }
    await multi.finish();
    for (const code of languages) {
      const file = path.join(dir,'单一语言 '+code+'.html');
      build(dir,[file,'--lang='+code]);
      assert.deepEqual(inspect(file,[code])[code],books[code],code+' selected strings');
      const single = await open(browser,file);
      assert.equal(await single.page.locator('.od-languages').count(),0);
      const digest = await interactive(single.page,books[code],code);
      const heights = await printLayout(single.page,'single '+code,books[code],overflow);
      assert.equal(digest,expected[code].digest,code+' body, links or figures');
      assert.deepEqual(heights,expected[code].heights,code+' A4 heights');
      const size = fs.statSync(file).size;
      assert(size>0 && size<bytes);
      await single.finish();
      console.log(code,size,'bytes,',manual.chapters,'chapters,',manual.figures,'figures,',
        manual.pages,'A4 sheets, max height',Math.max(...heights));
    }
    assert.deepEqual(overflow,[],'A4 overflow '+JSON.stringify(overflow));
    console.log('Full',bytes,'bytes.',languages.length,'offline editions matched.',
      invalid,'invalid argument cases rejected. Search, navigation, zoom, layout and CSP passed.');
  } finally { await browser.close(); }
}

const base = path.resolve(os.tmpdir());
const temporary = fs.mkdtempSync(path.join(base,'OpenDraw 手册 test '));
run(temporary).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{
  // The build writes regular HTML files directly in our unique test folder.
  assert.equal(path.dirname(temporary),base);
  for (const name of fs.readdirSync(temporary)) fs.unlinkSync(path.join(temporary,name));
  fs.rmdirSync(temporary);
});
