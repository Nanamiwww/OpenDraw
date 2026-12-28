// A clean browser context per case. Check both IndexedDB stores, not just row counts.
const assert=require('node:assert/strict'),fs=require('node:fs'),probe=require('./browser-local.cjs');
const scenario=async(mode,existing,cancel=true)=>probe(async({p,frame})=>{
 const dlg=p.locator('.dialog'),btn=name=>dlg.getByRole('button',{name,exact:true});
 const name=mode==='file'?'stepwise.chemdoc':'allocation.chemdoc',size=mode==='file'?2:3;
 const file={name,mimeType:'text/plain',buffer:fs.readFileSync('examples/'+name)};
 const load=async()=>{await p.locator('#menubar button').getByText('文件',{exact:true}).click();
   await p.locator('#popups .mi-label').getByText('本机资料库',{exact:true}).hover();
   await p.locator('#popups .mi-label').getByText('本机反应库…',{exact:true}).click();
   await dlg.locator('.reaction-library:not([inert])').waitFor();await frame()};
 const read=()=>p.evaluate(async()=>{
   const {localStore,contentID}=await import('./js/local-database.js'),db=localStore('Reactions');
   const result=[];for(const row of await db.list()){const {meta,value}=await db.get(row.id);result.push([meta,await contentID(value)])}
   return result;
 });
 const stage=async()=>{if(mode==='file')await dlg.locator('input[type=file]').setInputFiles(file);
   else await btn('加入画布反应').click();
   await btn('取消本批加入').waitFor();await dlg.locator('.rl-preview svg').waitFor({state:'attached'});await frame();
   assert.equal(await dlg.locator('.rl-card').count(),size)};
 const save=async()=>{await btn('保存修改').click();await p.waitForFunction(()=>!document.querySelector('.reaction-library').inert);await frame()};
 const add=async()=>{await btn('加入反应库').click();await btn('导入文件…').waitFor();await frame()};
 const title=dlg.locator('[data-field=title]'),discard=btn('放弃本条修改'),reject=btn('取消本批加入');
 if(mode==='canvas')assert(await p.evaluate(t=>a.loadFileData({Name:'test.chemdoc',Text:t}),file.buffer.toString()));
 await load();assert.deepEqual(await read(),[]);
 if(existing){await stage();await add()}
 const before=await read();assert.equal(before.length,existing?size:0);
 await stage();await dlg.locator('.rl-row input').last().uncheck();await title.fill('Draft 2301');
 const check=async()=>{assert.equal(await title.inputValue(),'Draft 2301');
   assert.equal(await dlg.locator('.rl-row input:checked').count(),size-1);
   assert.deepEqual(await read(),before)};
 if(cancel){
   await reject.click();await reject.click();
   assert.match(await dlg.locator('[role=alert]').innerText(),/请先保存或取消修改/);await check();
   await p.keyboard.press('Escape');await dlg.locator('.draft-question').waitFor();
   await dlg.locator('.draft-question button').first().click();await check();
 }
 await save();await check();assert.equal(await btn('加入反应库').isEnabled(),true);
 await title.fill('Discard me');await discard.click();await check();
 await reject.click();await btn('导入文件…').waitFor();assert.deepEqual(await read(),before);
 if(mode==='file'&&existing&&cancel){
   // Explicit addition of unchanged content is a duplicate, not a replacement.
   await stage();await add();assert.deepEqual(await read(),before);
   await stage();await title.fill('Interrupted');await save();
   // Abort this test profile's next reaction put after the metadata request.
   // The transaction must roll back both stores; staged data is retained.
   await p.evaluate(()=>{
     const real=IDBObjectStore.prototype.put;window.aborted=false;
     IDBObjectStore.prototype.put=function(...args){
       const result=real.apply(this,args);
       if(this.transaction.db.name==='OpenDraw.Reactions'&&this.name==='index'){
         IDBObjectStore.prototype.put=real;this.transaction.abort();window.aborted=true;
       }
       return result;
     };
   });
   await btn('加入反应库').click();
   await p.waitForFunction(()=>window.aborted&&!document.querySelector('.reaction-library').inert);
   assert.equal(await title.inputValue(),'Interrupted');assert.deepEqual(await read(),before);
   assert.equal(await btn('关闭').isEnabled(),true);assert.equal(await dlg.getAttribute('aria-busy'),null);
   await reject.click();await btn('导入文件…').waitFor();
   // Return a validation result after the form that owned it has closed.
   await stage();await title.fill('Stale form');
   await p.evaluate(()=>{
     const original=crypto.subtle.digest.bind(crypto.subtle);
     crypto.subtle.digest=(...args)=>{crypto.subtle.digest=original;
       return new Promise(resolve=>{window.releaseCheck=()=>resolve(original(...args))})};
   });
   await btn('保存修改').click();await p.waitForFunction(()=>!!window.releaseCheck);
   await btn('关闭').click();await btn('放弃修改并关闭').click();await dlg.waitFor({state:'hidden'});
   await load();await p.evaluate(()=>releaseCheck());await frame();
   assert.deepEqual(await read(),before);
   console.log('Duplicate skip, aborted transaction and stale validation passed.');
 }
 await stage();await title.fill('Close me');await btn('关闭').click();
 await btn('放弃修改并关闭').click();await dlg.waitFor({state:'hidden'});assert.deepEqual(await read(),before);
 await p.reload();await p.waitForFunction(()=>window.__app?.tabs.items);await load();
 assert.deepEqual(await read(),before);
 if(mode==='file'&&existing&&!cancel){
   const waitWrite=async label=>{
     await p.evaluate(()=>{
       const original=crypto.subtle.digest.bind(crypto.subtle);
       window.releaseCheck=null;
       crypto.subtle.digest=(...args)=>{crypto.subtle.digest=original;
         return new Promise(resolve=>{window.releaseCheck=()=>resolve(original(...args))})};
     });
     await btn(label).click();await p.waitForFunction(()=>!!window.releaseCheck);
     await p.keyboard.press('Escape');await frame();
     assert.equal(await dlg.locator('.draft-question').count(),0);
     assert.equal(await btn('关闭').isDisabled(),true);
     assert.equal(await dlg.getAttribute('aria-busy'),'true');
     await p.evaluate(()=>releaseCheck());
     await p.waitForFunction(()=>!document.querySelector('.reaction-library').inert);await frame();
     assert.equal(await btn('关闭').isEnabled(),true);
     assert.equal(await dlg.locator('.draft-question').count(),0);
   };
   await title.waitFor();await title.fill('Formal save');
   await waitWrite('保存修改');await title.waitFor();
   const saved=await read();assert.equal(saved.length,size);assert.equal(saved.filter(([m])=>m.title==='Formal save').length,1);
   await stage();await title.fill('Intentional addition');await save();
   await waitWrite('加入反应库');await btn('导入文件…').waitFor();
   const added=await read();assert.equal(added.filter(([m])=>m.title==='Intentional addition').length,1);
   assert(saved.every(([m,v])=>added.some(([b,w])=>m.id===b.id&&v===w)));
   await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});await load();
   assert.deepEqual(await read(),added);
   console.log('No discard dialog during pending formal or batch writes. Explicit commits survived reopen.');
 }
 console.log(mode,existing?'existing':'empty',cancel?'cancel-save':'save only',before.length,'IDs, metadata, payloads and restart OK');
},{width:1320,height:850,secure:true});
(async()=>{for(const mode of ['file','canvas'])for(const existing of [true,false])await scenario(mode,existing);
 await scenario('file',true,false)})().catch(e=>{console.error(e);process.exitCode=1});
