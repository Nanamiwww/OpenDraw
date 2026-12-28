const assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');

probe(async ({p,frame})=>{
  const lang=()=>p.evaluate(()=>document.documentElement.lang);
  assert.equal(await lang(),'de');
  const rows=await p.evaluate(async ()=>{
    const {preferredLanguage}=await import('./js/i18n.js');
    return [['zh'],['zh-Hant'],['zh_HK'],['zh-TW'],['zh-MO'],['zh-CN'],['zh-SG'],['zh-Hans'],['de-AT'],['ja-JP'],['ko-KR'],['fr-CA'],['pt-BR'],['es-MX'],['ru-RU'],['ar','fr-FR'],['it'],[''],[]].map(preferredLanguage);
  });
  assert.deepEqual(rows,['zh-CN','zh-TW','zh-TW','zh-TW','zh-TW','zh-CN','zh-CN','zh-CN','de','ja','ko','fr','pt','es','ru','fr','en','en','en']);
  const key='opendraw.locale.v1';
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
  await p.locator('#menubar button').first().click();await frame();
  await p.locator('#popups .mi').filter({hasText:'Importieren'}).first().hover();
  await p.locator('#popups .menu').nth(1).waitFor();
  const menu=await p.locator('#popups').innerText();
  assert(menu.includes('Strg+Shift+N')&&!menu.includes('Ctrl+'),menu);
  await p.keyboard.press('Escape');await p.keyboard.press('Escape');
  const show=()=>p.evaluate(()=>{const item=a.ui.menuDefs()[2].items.find(e=>typeof e.search==='string' && e.search.includes('language locale'));item.run()});
  await show();await p.locator('[data-locale=de]').click();
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'de');
  // Tabs exist before the asynchronous language pack has been installed.
  // Delay that response and wait for the menu, independently of the expected language.
  let requested=0;
  await p.route('**/locales/zh-TW.js',async route=>{
    requested++;
    await new Promise(resolve=>setTimeout(resolve,125));
    await route.fallback();
  });
  const reset=async code=>{
    await p.evaluate(([key,code])=>localStorage.setItem(key,code),[key,code]);
    await p.reload();await p.locator('#menubar button').first().waitFor({state:'attached'});
  };
  await reset('zh-CN');assert.equal(await lang(),'zh-CN');
  await reset('wrong-value');assert.equal(await lang(),'de');
  await reset('zh-TW');assert.equal(await lang(),'zh-TW');
  assert.equal(requested,1);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'zh-TW');
  console.log('Delayed language pack restored after reload without changing the saved preference.');
  console.log('First launch follows preferred languages. Explicit choices, including the detected language, persist. German shortcuts verified.');
},{locale:'de-AT'}).catch(e=>{console.error(e);process.exitCode=1});
