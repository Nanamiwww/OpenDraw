// Real frontend, synthetic documents, deterministic delayed IO. No registry/Office writes.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),crypto=require('crypto');
const source=path.resolve(process.argv[2]||path.join(__dirname,'../..')),out=path.resolve(process.argv[3]);
const dist=path.join(source,'frontend/dist');
if(fs.existsSync(out))throw Error('Output exists');
const {chromium}=require('playwright');
const hash=()=>Object.fromEntries(['index.html','css/app.css',...fs.readdirSync(path.join(dist,'js')).filter(n=>n.endsWith('.js')).map(n=>'js/'+n)].map(n=>[n,crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,n))).digest('hex')]));
const result={scope:'Actual frontend with synthetic IO, not native EXE/Office/DPI',tests:[],errors:[],sourceBefore:hash()};
let server,browser,ctx,p,origin;
async function fresh(){await ctx?.close();ctx=await browser.newContext({viewport:{width:1280,height:800}});await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());p=await ctx.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>result.errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.__app?.ui?.insToggle);await p.evaluate(async()=>{await document.fonts.ready;window.a=__app;window.be=(await import('./js/backend.js')).backend;window.D=(await import('./js/model.js')).Doc;window.rs=(await import('./js/recovery.js')).recoveryStore;be.setDirty=v=>{window.hostDirty=v};be.forceQuit=()=>{window.quit=true};window.add=(label)=>{a.history.run(()=>a.doc.addText(0,0,label));a.editor.render();};});}
async function test(name,fn){await fresh();try{const data=await fn();result.tests.push({name,status:'pass',data});}catch(e){result.tests.push({name,status:'fail',error:e.stack});}fs.writeFileSync(out+'.progress.json',JSON.stringify(result,null,2));}
const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const button=s=>p.getByRole('button',{name:s,exact:true});
(async()=>{
server=http.createServer((req,res)=>{const f=path.resolve(dist,decodeURIComponent(new URL(req.url,'http://x').pathname).replace(/^\/+/, '')||'index.html');if(!f.startsWith(dist+path.sep)){res.writeHead(403);return res.end();}fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream'});res.end(e?'missing':b);});});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});

await test('tab-style-active-inactive-dirty-and-stable-controls',async()=>{
 await p.evaluate(async()=>{add('A');window.first=a.tabs.active;await a.newDoc();window.second=a.tabs.active;a.tabs.activate(first);window.originalButton=document.querySelector('.document-tab.active .tab-select')});
 const r=await p.evaluate(()=>{const active=document.querySelector('.document-tab.active'),inactive=document.querySelector('.document-tab:not(.active)'),b=active.querySelector('.tab-select'),close=active.querySelector('.tab-close'),cs=getComputedStyle(active);return{track:getComputedStyle(document.getElementById('documentTabs')).backgroundColor,active:cs.backgroundColor,top:cs.borderTopColor,topWidth:cs.borderTopWidth,weight:getComputedStyle(b).fontWeight,otherWeight:getComputedStyle(inactive.querySelector('.tab-select')).fontWeight,dirty:!active.querySelector('.tab-dirty').hidden,aria:b.getAttribute('aria-label'),icons:active.querySelectorAll('.tab-icon svg').length,close:{w:close.clientWidth,h:close.clientHeight,svg:!!close.querySelector('svg')}}});
 assert.notEqual(r.track,r.active);assert.notEqual(r.top,r.track);assert(Number.parseFloat(r.topWidth)>=2);assert(Number(r.weight)>Number(r.otherWeight));assert(r.dirty&&r.icons===1&&r.close.svg);assert.match(r.aria,/未保存/);assert(r.close.w>=24&&r.close.h>=24);
 const track=await p.locator('#documentTabs').boundingBox(),tab=await p.locator('.document-tab.active').boundingBox();assert.equal(tab.y,track.y);assert.equal(tab.height,track.height);
 assert.equal((await p.locator('.document-tab').first().boundingBox()).x,(await p.locator('#palette').boundingBox()).width);
 await p.evaluate(()=>{a.setDirty(false);a.setDirty(true);a.tabs.render()});assert(await p.evaluate(()=>originalButton===document.querySelector('.document-tab.active .tab-select')));assert.equal(await p.locator('.document-tab.active .tab-icon svg').count(),1);return r;
});
await test('long-title-escaped-dirty-and-close-remain-visible',async()=>{
 await p.setViewportSize({width:960,height:600});await p.evaluate(()=>{a.fileName='<img src=x>_'+('很长的文件名').repeat(25);a.setDirty(true);a.tabs.render()});
 const r=await p.evaluate(()=>{const t=document.querySelector('.document-tab'),b=t.getBoundingClientRect(),x=t.querySelector('.tab-close').getBoundingClientRect(),d=t.querySelector('.tab-dirty').getBoundingClientRect(),l=t.querySelector('.tab-label');return{w:b.width,closeInside:x.left>=b.left&&x.right<=b.right,dirtyInside:d.left>=b.left&&d.right<=b.right,ellipsis:getComputedStyle(l).textOverflow,overflow:l.scrollWidth>l.clientWidth,imgs:t.querySelectorAll('img').length,title:t.querySelector('.tab-select').title}});assert(r.w<=240&&r.closeInside&&r.dirtyInside&&r.overflow);assert.equal(r.ellipsis,'ellipsis');assert.equal(r.imgs,0);assert.match(r.title,/<img src=x>/);return r;
});
await test('svg-close-and-new-controls-operate-correct-tab',async()=>{
 await p.evaluate(async()=>{add('keep A');window.first=a.tabs.active});await p.locator('.tab-new svg').click();assert.equal(await p.locator('#documentTabs [role=tab]').count(),2);
 await p.locator('.tab-close[data-close-id="1"] svg').click();await button('取消').click();assert.equal(await p.locator('#documentTabs [role=tab]').count(),2);assert(await p.evaluate(()=>a.tabs.active===first));
 await p.locator('.document-tab.active .tab-close').focus();await p.keyboard.press('Enter');await button('不保存').click();assert.equal(await p.locator('#documentTabs [role=tab]').count(),1);return{cancelKeeps:true,keyboardClose:true};
});
await test('canvas-panel-removes-document-style-keeps-chemistry',async()=>{
 assert.equal(await p.locator('#inspector [data-sec=style]').count(),0);
 await p.evaluate(()=>{a.history.run(()=>{for(const ox of [0,70]){const ids=[];for(let i=0;i<6;i++)ids.push(a.doc.addAtom(ox+14.4*Math.cos(i*Math.PI/3),14.4*Math.sin(i*Math.PI/3),{el:'C'}).id);for(let i=0;i<6;i++)a.doc.addBond(ids[i],ids[(i+1)%6],{order:i%2?1:2});}});a.editor.clearSelection(false);a.editor.fit();a.editor.render();a.ui.refresh()});
 assert.equal(await p.locator('#inspector [data-sec=style]').count(),0);assert.equal(await p.locator('#inspector [data-sec=chem]').count(),1);await p.locator('#inspector [data-sec=chem] > summary').click();await frame();assert.match(await p.locator('#inspector').innerText(),/组成|分子式/);await p.waitForFunction(()=>[...document.querySelectorAll('.ins-float,details.sec[open] > .sec-body')].every(e=>getComputedStyle(e).opacity==='1'));await p.screenshot({path:out+'.canvas-panel.png'});return{documentStyleRemoved:true,chemistryKept:true};
});
await test('topbar-document-style-still-applies-and-undoes',async()=>{
 const before=await p.evaluate(()=>a.doc.style.labelSize);await p.locator('#styleSwitch').click();await p.locator('.sp-item').filter({has:p.locator('.sp-name',{hasText:/^RSC/})}).click();await button('应用到整个文档').click();assert.notEqual(await p.evaluate(()=>a.doc.style.labelSize),before);assert.equal(await p.locator('#inspector [data-sec=style]').count(),0);await p.keyboard.press('Control+z');assert.equal(await p.evaluate(()=>a.doc.style.labelSize),before);return{toolbarAndUndoWork:true};
});
await test('selected-atom-retains-selection-style',async()=>{
 await p.evaluate(()=>{a.history.run(()=>{const x=a.doc.addAtom(0,0,{el:'C'}),y=a.doc.addAtom(14.4,0,{el:'O'});a.doc.addBond(x.id,y.id,{order:1});a.editor.sel.atoms.add(x.id)});a.editor.selectionChanged();a.ui.refresh()});assert.match(await p.locator('#inspector [data-sec=style] > summary').innerText(),/选区样式/);return{selectionStyleKept:true};
});
await test('tabstrip-stable-during-floating-panel-toggle',async()=>{
 await p.evaluate(async()=>{add('A');await a.newDoc();add('B');a.fileName='未命名 3';a.tabs.render()});
 const before=await p.locator('#documentTabs').boundingBox();await p.evaluate(()=>a.ui.insToggle.click());await frame();assert.deepEqual(await p.locator('#documentTabs').boundingBox(),before);await p.evaluate(()=>a.ui.insToggle.click());await frame();assert.deepEqual(await p.locator('#documentTabs').boundingBox(),before);await p.waitForFunction(()=>getComputedStyle(document.querySelector('.ins-float')).opacity==='1');await p.screenshot({path:out+'.tabs-overview.png'});return{stable:true};
});
await test('palette-extends-up-tabs-only-over-canvas',async()=>{
 const values=[];for(const [width,height] of [[1280,800],[960,600],[960,420]]){await p.setViewportSize({width,height});await frame();const r=await p.evaluate(()=>{const b=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,height:r.height}};return{top:b('.topbar'),palette:b('.palette'),tabs:b('#documentTabs'),canvas:b('#canvasWrap'),panel:b('.ins-float'),status:b('#statusbar')}});assert.equal(r.palette.y,r.top.bottom);assert.equal(r.tabs.x,r.palette.right);assert.equal(r.tabs.x,r.canvas.x);assert.equal(r.tabs.y,r.palette.y);assert.equal(r.tabs.bottom,r.canvas.y);assert.equal(r.canvas.bottom,r.status.y);assert.equal(r.palette.bottom,r.canvas.bottom);assert(r.panel.y>=r.canvas.y&&r.panel.bottom<=r.canvas.bottom);values.push({width,height,...r})}return values;
});
await test('embedded-layout-has-no-empty-tab-row',async()=>{
 await p.evaluate(()=>a.startEmbedded({Active:true,Session:'test',HostApp:'PowerPoint',HostDoc:'synthetic',Doc:JSON.stringify(a.doc.toJSON())}));await frame();assert(await p.locator('#documentTabs').isHidden());const r=await p.evaluate(()=>{const b=s=>{const r=document.querySelector(s).getBoundingClientRect();return{y:r.y,bottom:r.bottom,height:r.height}};return{bar:b('#embedBar'),canvas:b('#canvasWrap'),palette:b('#palette'),status:b('#statusbar'),panel:b('.ins-float')}});assert.equal(r.canvas.y,r.bar.bottom);assert.equal(r.palette.y,r.canvas.y);assert.equal(r.canvas.bottom,r.status.y);assert(r.panel.y>=r.canvas.y&&r.panel.bottom<=r.canvas.bottom);return r;
});
})().catch(e=>result.fatal=e.stack).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));result.sourceAfter=hash();result.sourceUnchanged=JSON.stringify(result.sourceBefore)===JSON.stringify(result.sourceAfter);result.counts={pass:result.tests.filter(t=>t.status==='pass').length,fail:result.tests.filter(t=>t.status==='fail').length};fs.writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({counts:result.counts,errors:result.errors,fatal:result.fatal}));process.exitCode=result.fatal||result.counts.fail||result.errors.length||!result.sourceUnchanged?1:0;});
