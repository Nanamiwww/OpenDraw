// Browser acceptance against the built site, with a fresh profile and no remote requests.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL,fileURLToPath}=require('node:url');
const {createHash}=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assets=require('../manual-assets.cjs');
const root=path.resolve(process.argv[2]||'');
if(!process.argv[2]||!fs.existsSync(path.join(root,'index.html')))throw Error('node tools/site/test.cjs <built-site> [output]');
const out=process.argv[3]?path.resolve(process.argv[3]):null;
if(out)fs.mkdirSync(out,{recursive:true});
const res={layout:[],books:[],links:0,downloads:[],previews:[],cases:[],errors:[],webRequests:[]};
const sha=data=>createHash('sha256').update(data).digest('hex');
let http;
const file=f=>http?http.prefix+f:pathToFileURL(path.join(root,f)).href;
function save(){if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(res,null,2)+'\n');}
async function inspect(p){
 const links=await p.evaluate(()=>[...document.querySelectorAll('a[href],img[src],link[href],script[src]')].map(a=>[a.localName,a.href||a.src]).filter(e=>e[1]));
 for(const [,url] of links){
  const u=new URL(url);if(u.protocol==='https:'){assert.equal(u.hostname,'github.com');continue;}
  if(http)assert.equal(u.origin,http.origin,url);else assert.equal(u.protocol,'file:',url);
  const abs=http?http.local(u):fileURLToPath(u);
  assert(abs,'Not a public resource: '+url);
  assert(fs.statSync(abs).isFile(),url);res.links++;
  if(u.hash&&!u.pathname.endsWith('/manual/index.html')&&p.url().split('#')[0]===url.split('#')[0]){
    assert(await p.evaluate(h=>!!document.getElementById(h.slice(1)),u.hash),'Missing anchor '+url);
  }
 }
}
async function download(p,link,diskFile) {
 const [d]=await Promise.all([p.waitForEvent('download',{timeout:30000}),link.click()]);
 assert.equal(d.suggestedFilename(),path.basename(diskFile));
 const actual=sha(fs.readFileSync(await d.path()));
 assert.equal(actual,sha(fs.readFileSync(diskFile)));
 res.downloads.push([d.suggestedFilename(),actual]);
 await d.delete();
}
async function web(){
 const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
 try{
 const ctx=await browser.newContext({viewport:{width:1440,height:930},locale:'zh-CN',serviceWorkers:'block',reducedMotion:'reduce'});
 await ctx.route(/https?:.*/,async route=>{
   if(http && new URL(route.request().url()).origin===http.origin)return route.continue();
   res.webRequests.push(route.request().url());await route.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(9000);
 p.on('pageerror',e=>res.errors.push(e.message));
 p.on('console',msg=>{if(msg.type()==='error')res.errors.push(msg.text().slice(0,180));});
 const q=s=>p.locator(s);
 const shot=async(name,fullPage=false)=>{if(out)await p.screenshot({path:path.join(out,name+'.png'),animations:'disabled',fullPage});};
 const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 async function layout(label){
   const result=await p.evaluate(()=>{
    const w=document.documentElement.clientWidth;
    const large=[...document.querySelectorAll('.ic')].filter(e=>e.getBoundingClientRect().width>42);
    const overflow=[...document.querySelectorAll('button,.compound-label,.case,.case-top,.viewer,.buttons,.bar,.mini-fig h3,.od-controls,.od-panel,.od-pages,.od-guide article:not([hidden])')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className||e.localName,e.textContent.slice(0,23),e.clientWidth,e.scrollWidth]).slice(0,7);
    return {w,doc:document.documentElement.scrollWidth,icons:large.length,overflow};
   });
   res.layout.push([label,result]);
   if(result.w!==result.doc||result.icons||result.overflow.length)console.log(label,result.w,JSON.stringify(result).slice(0,240));
 }
 for(const lang of ['zh','en']){
  const suffix=lang==='zh'?'':'-en',home='index'+suffix+'.html',gallery='gallery'+suffix+'.html';
  for(const fileName of [home,gallery,'security'+suffix+'.html']){
    await p.goto(file(fileName));
    await p.evaluate(()=>document.fonts.ready);await inspect(p);
    for(const width of [320,360,390,540,760,801,900,1024,1280,1440,1920]){
      await p.setViewportSize({width,height:width<790?850:960});await frame();
      await layout(fileName);
      if(fileName===home){
        if(width===390||width===1440){
          await p.evaluate(async()=>{for(const img of document.querySelectorAll('img[src]')){img.loading='eager';await img.decode();}});
          await shot(lang+'-'+width);await shot(lang+'-'+width+'-full',true);
        }
        if([320,390,801,1280].includes(width))for(let i=0;i<5;i++){
          const active=q('.molecule:not([hidden])');
          assert.equal(await active.locator('.shown').count(),1);
          await layout(lang+'-'+i);
          await active.locator('.step[data-step="1"]').click();
        }
      }
    }
    await p.setViewportSize({width:1380,height:940});
  }
  await p.goto(file(home));
  await q('.hero .buttons .plain').click();await q('#guide-01:not([hidden])').waitFor();
  assert.equal(await q('#lang').inputValue(),lang==='zh'?'zh-CN':'en');
  await p.goto(file(home));
  for(let i=0;i<5;i++){
    const a=q('.molecule:not([hidden])');
    const id=await a.getAttribute('data-id');
    if(id==='metal'){
      const charge=await a.locator('.formula').evaluate(x=>{
       const c=x.querySelector('sup'),sub=x.querySelector('sub');
       return [c?.textContent,c?.getBoundingClientRect().top<sub?.getBoundingClientRect().top-4];
      });
      assert.deepEqual(charge,['2+',true],'Check superscript charge in ruthenium example');
      await shot(lang+'-metal');
    }
    for(const l of ['zh','en']){
      await a.locator('[data-language="'+l+'"]').click();
      const parts=a.locator('.compound-name:not([hidden]) .token');
      for(let j=0;j<await parts.count();j++){
        const part=parts.nth(j);await part.hover();await frame();
        const layer=await part.getAttribute('data-area');
        assert.equal(await a.locator('.shown').getAttribute('data-mark'),layer);
        const atoms=await a.locator('.shown circle').count();assert(atoms>0);
        res.cases.push([lang,id,l,j,layer,atoms]);
      }
    }
    const link=a.locator('[download]');
    if(lang==='zh')await download(p,link,path.join(root,await link.getAttribute('href')));
    await a.locator('[data-step="1"]').click();
  }
  const visible=q('.molecule:not([hidden])');
  await visible.locator('[data-language=zh]').click();
  const part=visible.locator('.compound-name[lang=zh] .token').nth(1);
  await part.focus();await p.keyboard.press('Enter');await p.mouse.move(1,1);
  assert.equal(await visible.locator('.shown circle').count(),6);
  await p.keyboard.press('Escape');assert.equal(await visible.locator('.shown').count(),0);
  const atom=await visible.locator('[data-mark="1"] circle').last().boundingBox();
  await p.mouse.move(atom.x+atom.width/2,atom.y+atom.height/2);await frame();
  assert.equal(await visible.locator('.shown').getAttribute('data-mark'),'1');
  for(let i=0;i<5;i++){
    await q('.choice button').nth(i).click();
    const slide=q('.slide:not([hidden])');await slide.locator('img').evaluate(i=>i.decode());
    if(await slide.getAttribute('id')==='panel-light'){
      const data=slide.locator('a.sample[download]');
      assert.equal(await data.getAttribute('href'),'examples/emission-cie.tsv');
      await download(p,data,path.join(root,'examples/emission-cie.tsv'));
    }
    await slide.locator('.expand').click();await q('dialog[open] img').evaluate(i=>i.decode());
    res.previews.push([lang,await slide.getAttribute('id')]);await p.keyboard.press('Escape');
    assert(!await q('dialog').isVisible());
    if(i===4)await shot(lang+'-orbitals');
  }
  await q('.hero .primary').click();await frame();assert.equal(new URL(p.url()).hash,'#download');
  await shot(lang+'-download');
  if(lang==='zh' && (await q('table [download]').count()) && (await q('table [download]').first().getAttribute('href')).startsWith('../packages/')){
   const assets=await q('.delivery a[download]').all();assert.equal(assets.length,5);
   for(const a of assets)await download(p,a,path.join(root,await a.getAttribute('href')));
  }
  await q('.faq summary').first().click();assert(await q('.faq details[open]').count());
  await q('.mini-fig').last().click();await q('.case:target').waitFor();
  assert.equal(await q('.case:target').getAttribute('data-category'),'peptide');
  await q('[data-filter=all]').click();assert.equal(await q('.case:visible').count(),24);
  const input=q('#search');await input.fill('borolan');
  assert(await q('.case:visible').count()>0);await input.fill('硼');assert(await q('.case:visible').count()>0);
  await input.fill('zz-unknown');await q('#empty button').click();assert.equal(await q('.case:visible').count(),24);
  await q('.case').first().locator('.expand').click();await q('dialog[open] img').evaluate(i=>i.decode());await q('.zoom button').click();
  await q('[data-filter=coord]').click();assert.equal(await q('.case:visible').count(),4);
  const item=q('.case:visible').first(),ln=item.locator('[download]');
  await download(p,ln,path.join(root,await ln.getAttribute('href')));
  await p.setViewportSize({width:390,height:850});await q('#menu').click();await q('#nav a').nth(2).click();
  await q('.od-index [aria-current]').waitFor();assert.equal(await q('#lang').inputValue(),lang==='zh'?'zh-CN':'en');
  await p.setViewportSize({width:1440,height:940});save();
 }
 await p.goto(file('manual/index.html')+'#zh-CN/guide-24');
 await q('#guide-24').waitFor();
 for(const code of ['zh-CN','zh-TW','en','ja','ko','de','fr','es','pt','ru']){
  await q('#lang').selectOption(code);
  await p.waitForFunction(c=>document.documentElement.lang===c&&document.querySelector('#guide-24:not([hidden])'),code);
  const rows=await p.evaluate(()=>[...document.querySelectorAll('.od-pages img')].map(i=>[i.dataset.figure,i.getAttribute('src')]));
  assert.equal(rows.length,assets.figures);assert.equal(await q('.od-index button').count(),120);
  for(const [id,link] of rows){
    assert.equal(link,assets.fileFor(code,id));const src=path.join(__dirname,'../../frontend/dist/guide',link);
    assert(fs.readFileSync(src).equals(fs.readFileSync(path.join(root,'manual',link))),link);
  }
  await q('#guide-24 img').first().evaluate(i=>i.decode());
  const search=q('.od-guide input');await search.fill('guide-119');assert(await q('#guide-119').isVisible());
  await search.press('Escape');await search.fill('guide-24');assert(await q('#guide-24').isVisible());
  await frame();await layout(code+'-desktop');
  await p.setViewportSize({width:360,height:810});await frame();await layout(code+'-mobile');
  await p.setViewportSize({width:1310,height:900});res.books.push([code,120,rows.length]);
 }
 await p.goBack();await p.waitForFunction(()=>document.documentElement.lang==='pt');
 await q('#lang').selectOption('zh-CN');await q('#guide-24').waitFor();
 await q('#guide-24 img').first().click();await p.keyboard.press('Escape');
 await p.evaluate(()=>{
   const menu=document.querySelector('#lang');
   for(const l of ['ja','ko','en','zh-CN']){menu.value=l;menu.dispatchEvent(new Event('change'));}
 });
 await frame();await p.waitForFunction(()=>document.documentElement.lang==='zh-CN'&&document.querySelector('#lang').value==='zh-CN'&&!document.querySelector('.od-guide[aria-busy]'));
 assert.equal(new URL(p.url()).hash,'#zh-CN/guide-24');
 assert.equal(res.webRequests.length,0);assert.deepEqual(res.errors,[]);
 const failures=res.layout.filter(([,r])=>r.w!==r.doc||r.icons||r.overflow.length);
 assert.equal(failures.length,0,JSON.stringify(failures.slice(0,2)));
 console.log('OK',res.layout.length,'layouts,',res.books.length,'manuals,',res.cases.length,'name interactions,',res.downloads.length,'downloads.');
 }finally{save();await browser.close();}
}
(async()=>{
 if(process.argv[4]==='--http')http=await require('./http-test.cjs')(root);
 else if(process.argv[4])throw Error('Unknown test mode');
 res.context=http?'http-subdirectory':'file';
 try{await web();}finally{http?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
