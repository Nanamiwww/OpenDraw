// Real frontend in headless Edge. No native Office, registry writes or user files.
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict'), crypto = require('crypto');
const arg = (n, d) => process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d;
const source = path.resolve(arg('--source', path.join(__dirname, '../..'))), dist = path.join(source, 'frontend/dist');
const out = path.resolve(arg('--out', 'ui133-result.json')), shots = path.join(path.dirname(out), path.basename(out, '.json') + '-images');
if (fs.existsSync(out)) throw Error('Output exists');
const { chromium } = require(process.env.OPENDRAW_PLAYWRIGHT_PATH || 'playwright');
const hashFiles = () => Object.fromEntries(['css/app.css','index.html',...fs.readdirSync(path.join(dist,'js')).filter(n=>n.endsWith('.js')).map(n=>'js/'+n)].map(n=>[n,crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,n))).digest('hex')]));
const result = { scope: 'Headless actual frontend layout and real pointer/keyboard workflows; synthetic documents. Device scale is browser-only, not Windows DPI validation.', source, tests: [], errors: [], sourceBefore: hashFiles() };
let server, browser, context, page, origin;
async function fresh(viewport={width:1366,height:850}, density=1) {
  await context?.close(); context=await browser.newContext({locale:'zh-CN',viewport,deviceScaleFactor:density});
  await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>result.errors.push(e.message));
  await page.goto(origin);await page.waitForFunction(()=>window.__app?.ui?.insToggle);
  await page.evaluate(async()=>{await document.fonts.ready;__app.ui.closeModal();});
  await frame();
}
const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function scene(select=true) {
  await page.evaluate(async select=>{
    const {Doc}=await import('./js/model.js');const d=new Doc(), ids=[];
    for(let i=0;i<6;i++) ids.push(d.addAtom(Math.cos(i*Math.PI/3)*14.4,Math.sin(i*Math.PI/3)*14.4,{el:'C'}).id);
    for(let i=0;i<6;i++)d.addBond(ids[i],ids[(i+1)%6],{order:i%2?1:2});
    const a=d.addAtom(70,0,{el:'N'}), b=d.addAtom(84.4,0,{el:'O'});d.addBond(a.id,b.id,{order:1});
    __app.replaceDoc(d);if(select)ids.forEach(id=>__app.editor.sel.atoms.add(id));
    __app.editor.selectionChanged();__app.editor.fit();__app.ui.refresh();
  },select);await frame();
}
const button=n=>page.getByRole('button',{name:n,exact:true});
async function geometry(){return page.evaluate(()=>{const rect=id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};return{panel:rect('inspectorFloat'),canvas:rect('canvasWrap'),status:rect('statusbar'),view:__app.editor.viewRectScreen(),pan:{...__app.editor.pan},zoom:__app.editor.zoom};});}
async function screenshot(name){fs.mkdirSync(shots,{recursive:true});await page.screenshot({path:path.join(shots,name+'.png')});}
async function test(name,fn){try{await fresh();const detail=await fn();result.tests.push({name,status:'pass',detail});console.log('PASS '+name);}catch(e){result.tests.push({name,status:'fail',error:e.stack});console.log('FAIL '+name+': '+e.message);await screenshot('FAIL-'+name).catch(()=>{});}fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out+'.progress.json',JSON.stringify(result,null,2));}
(async()=>{
  server=http.createServer((req,res)=>{const p=path.resolve(dist,decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html');if(!p.startsWith(dist+path.sep)){res.writeHead(403);res.end();return;}fs.readFile(p,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm'})[path.extname(p)]||'application/octet-stream'});res.end(e?'missing':b);});});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});

  for(const [width,height] of [[960,600],[961,601],[1367,853],[960,420]]) await test(`first-guide-${width}-${height}`,async()=>{
    await fresh({width,height});await page.locator('.ins-grip').focus();for(let i=0;i<16;i++)await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('#inspector details[data-sec="style"]').count(),0);await frame();
    const r=await page.evaluate(()=>{const es=document.querySelector('#emptyState'),c=document.querySelector('#canvasWrap').getBoundingClientRect(),e=es.getBoundingClientRect();return{cx:e.x+e.width/2,canvasCX:c.x+c.width/2,buttons:[...es.querySelectorAll('button')].filter(b=>b.offsetWidth).map(b=>{const r=b.getBoundingClientRect();return{text:b.textContent,inside:r.y>=c.y&&r.bottom<=c.bottom,hits:[.05,.5,.95].map(v=>b.contains(document.elementFromPoint(r.x+r.width*v,r.y+r.height/2)))}})};});
    assert(Math.abs(r.cx-r.canvasCX)<1);assert(r.buttons.length>1);assert(r.buttons.every(b=>b.inside&&b.hits.every(Boolean)),JSON.stringify(r));await screenshot(`guide-${width}-${height}`);return r;
  });
  await test('mixed-text-row-details-budget-and-locate',async()=>{
    await fresh({width:960,height:600});await scene();await page.evaluate(()=>{for(let i=0;i<2;i++)__app.ui.toast('名称 '+i,'info',null,0,{dismiss:'关闭',detail:i?Array.from({length:40},(_,j)=>({text:'结构 '+j+'：'+('很长的中文命名位次与基团—').repeat(8),locate:()=>window.located=j})):Array.from({length:60},(_,j)=>'Name '+j+': '+('very-long-systematic-name-').repeat(5)).join('\n')});__app.ui.toast('无法读取：测试无效 MOL','err',null,0,{dismiss:'关闭'});});
    for(let i=0;i<2;i++)await button('详情').first().click();await frame();
    const r=await page.evaluate(()=>{const b=document.querySelector('#toasts').getBoundingClientRect(),c=document.querySelector('#canvasWrap').getBoundingClientRect();return{top:b.top,bottom:b.bottom,canvasTop:c.top,canvasBottom:c.bottom,close:[...document.querySelectorAll('#toasts .toast-btn')].filter(x=>x.textContent==='关闭').map(x=>{const r=x.getBoundingClientRect();return x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),details:[...document.querySelectorAll('.toast-detail')].map(e=>({h:e.clientHeight,scroll:e.scrollHeight}))};});
    assert(r.top>=r.canvasTop&&r.bottom<=r.canvasBottom);assert(r.close.every(Boolean));assert(r.details.every(x=>x.h<x.scroll));const before=await geometry();await page.locator('.toast-detail.rows').hover();await page.mouse.wheel(0,500);await frame();assert.deepEqual((await geometry()).pan,before.pan);await page.locator('.toast-link').last().scrollIntoViewIfNeeded();await page.locator('.toast-link').last().click();assert.equal(await page.evaluate(()=>window.located),39);await screenshot('mixed-details');return r;
  });
  await test('many-notices-keyboard-close-reachable',async()=>{
    await fresh({width:960,height:420});await scene();await page.evaluate(()=>{for(let i=0;i<24;i++)__app.ui.toast('独立提示 '+i,'info',null,0,{dismiss:'关闭'});});await frame();const b=await page.locator('#toasts').boundingBox();assert(b.y>=46&&b.y+b.height<=394);let n=24;while(n){const close=button('关闭').first();await close.focus();await page.keyboard.press('Enter');n--;assert.equal(await page.locator('#toasts .toast').count(),n);}return{closed:24,bounds:b};
  });
  for(const reduced of [false,true])await test('motion-focus-immediate-close-'+reduced,async()=>{
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});await scene();const before=await geometry();await page.locator('#styleSwitch').click();const style=await page.locator('.popover').evaluate(e=>({animation:getComputedStyle(e).animationName,duration:getComputedStyle(e).animationDuration,focused:e.contains(document.activeElement)}));assert.equal(style.animation,reduced?'none':'surface-enter');assert(style.focused);await page.keyboard.press('Escape');assert.equal(await page.locator('.popover').count(),0);assert(await page.locator('#styleSwitch').evaluate(e=>e===document.activeElement));assert.deepEqual((await geometry()).pan,before.pan);await page.evaluate(()=>__app.ui.toast('短提示','info',null,0,{dismiss:'关闭'}));await button('关闭').click();assert.equal(await page.locator('#toasts .toast').count(),0);return style;
  });
  await test('entry-frame-observation',async()=>{
    const r=await page.evaluate(async()=>{const times=[];let last=performance.now();__app.ui.toast('动画帧观察','info',null,0,{dismiss:'关闭'});for(let i=0;i<30;i++)await new Promise(resolve=>requestAnimationFrame(t=>{times.push(t-last);last=t;resolve()}));return{frames:times,environment:'headless Edge, not native EXE or Windows DPI'};});return r;
  });
  await test('cleanup-salt-button-undo-redo-repeat',async()=>{
    await page.evaluate(async()=>{const io=await import('./js/io.js'),{Doc}=await import('./js/model.js'),r=await import('./js/rdkit.js');await r.loadRDKit('lib/');const d=new Doc();io.addMolToDoc(d,io.smilesToMol('O=C1OC2(c3ccc([O-])cc3Oc3cc(O)ccc32)c2ccccc21.[Na+]'),{});__app.replaceDoc(d);__app.editor.selectAll();__app.editor.fit();__app.ui.refresh();window.cleanBefore=JSON.stringify(d.toJSON());});
    await button('整理结构').click();await frame();
    const r=await page.evaluate(()=>({after:JSON.stringify(__app.doc.toJSON()),before:cleanBefore,steps:__app.history.undoStack.length,toasts:[...document.querySelectorAll('.toast')].map(e=>e.textContent)}));
    assert.notEqual(r.after,r.before);assert.equal(r.steps,1);assert(r.toasts.some(s=>/已整理 1/.test(s)));
    await page.keyboard.press('Control+z');assert.deepEqual(await page.evaluate(()=>__app.doc.toJSON()),JSON.parse(r.before));
    await page.keyboard.press('Control+y');assert.deepEqual(await page.evaluate(()=>__app.doc.toJSON()),JSON.parse(r.after));
    await page.keyboard.press('Control+Shift+k');assert.equal(await page.evaluate(()=>__app.history.undoStack.length),1);assert.match(await page.locator('#toasts').innerText(),/无需调整/);await screenshot('cleanup-salt');return{historySteps:1,undoExact:true,redoExact:true,repeatNoExtraUndo:true};
  });
  await test('cleanup-empty-and-text-selection-feedback',async()=>{
    await page.evaluate(async()=>{await(await import('./js/rdkit.js')).loadRDKit('lib/');__app.cleanStructure();});assert.match(await page.locator('#toasts').innerText(),/没有可整理/);
    await scene(false);await page.evaluate(()=>{const t=__app.doc.addText(0,70,'测试文字');__app.editor.sel.texts.add(t.id);__app.editor.selectionChanged();window.cleanBefore=JSON.stringify(__app.doc.toJSON());__app.cleanStructure();});assert.equal(await page.evaluate(()=>JSON.stringify(__app.doc.toJSON())===cleanBefore),true);assert.match(await page.locator('#toasts').innerText(),/请先选中/);return{noMutation:true};
  });
})().catch(e=>result.fatal=e.stack).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));result.sourceAfter=hashFiles();result.sourceUnchanged=JSON.stringify(result.sourceBefore)===JSON.stringify(result.sourceAfter);result.counts={pass:result.tests.filter(t=>t.status==='pass').length,fail:result.tests.filter(t=>t.status==='fail').length};fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({counts:result.counts,errors:result.errors,fatal:result.fatal,sourceUnchanged:result.sourceUnchanged}));process.exitCode=result.fatal||result.counts.fail||result.errors.length||!result.sourceUnchanged?1:0;});
