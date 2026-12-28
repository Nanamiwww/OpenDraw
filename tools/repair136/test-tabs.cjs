// Real frontend, synthetic documents, deterministic delayed IO. No registry/Office writes.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),crypto=require('crypto');
const source=path.resolve(process.argv[2]||path.join(__dirname,'../..')),out=path.resolve(process.argv[3]);
const dist=path.join(source,'frontend/dist');
if(fs.existsSync(out))throw Error('Output exists');
const {chromium}=require('playwright');
const hash=()=>Object.fromEntries(['index.html','css/app.css',...fs.readdirSync(path.join(dist,'js')).filter(n=>n.endsWith('.js')).map(n=>'js/'+n)].map(n=>[n,crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,n))).digest('hex')]));
const result={scope:'Actual frontend with synthetic IO, not native EXE/Office/DPI',tests:[],errors:[],sourceBefore:hash()};
let server,browser,ctx,p,origin;
async function fresh(){await ctx?.close();ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1280,height:800}});await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());p=await ctx.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>result.errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.__app?.ui?.insToggle);await p.evaluate(async()=>{await document.fonts.ready;window.a=__app;window.be=(await import('./js/backend.js')).backend;window.D=(await import('./js/model.js')).Doc;window.rs=(await import('./js/recovery.js')).recoveryStore;be.setDirty=v=>{window.hostDirty=v};be.forceQuit=()=>{window.quit=true};window.add=(label)=>{a.history.run(()=>a.doc.addText(0,0,label));a.editor.render();};});}
async function test(name,fn){await fresh();try{const data=await fn();result.tests.push({name,status:'pass',data});}catch(e){result.tests.push({name,status:'fail',error:e.stack});}fs.writeFileSync(out+'.progress.json',JSON.stringify(result,null,2));}
const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const button=s=>p.getByRole('button',{name:s,exact:true});
(async()=>{
server=http.createServer((req,res)=>{const f=path.resolve(dist,decodeURIComponent(new URL(req.url,'http://x').pathname).replace(/^\/+/, '')||'index.html');if(!f.startsWith(dist+path.sep)){res.writeHead(403);return res.end();}fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream'});res.end(e?'missing':b);});});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
await test('open-several-isolate-bad-file-deduplicate-unsaved',async()=>{
 const r=await p.evaluate(async()=>{const d=new D();d.addText(0,0,'原文件');be.readFile=async path=>({Name:path.split('/').pop(),Path:path,Text:path.includes('broken')?'not a document':JSON.stringify(d.toJSON())});await a.openPaths(['C:/tests/A.chemdoc','C:/tests/broken.chemdoc','C:/tests/B.chemdoc']);add('编辑B');const b=a.tabs.active;await a.openRecent('C:/tests/B.chemdoc');return{tabs:a.tabs.items.length,same:b===a.tabs.active,text:[...a.doc.texts.values()].map(t=>t.text),dirty:a.dirty,toasts:document.getElementById('toasts').textContent};});assert.equal(r.tabs,2);assert(r.same&&r.dirty);assert(r.text.includes('编辑B'));assert.match(r.toasts,/broken/);return r;
});
await test('actual-multiple-file-picker',async()=>{
 const doc=await p.evaluate(()=>{const d=new D();d.addText(0,0,'多选文件');return JSON.stringify(d.toJSON())});
 await frame();await p.bringToFront();await p.evaluate(()=>a.editor.svg.focus());const [c]=await Promise.all([p.waitForEvent('filechooser'),p.keyboard.press('Control+o')]);assert(c.isMultiple());await c.setFiles([{name:'first.chemdoc',mimeType:'text/plain',buffer:Buffer.from(doc)},{name:'second.chemdoc',mimeType:'text/plain',buffer:Buffer.from(doc)}]);await p.waitForFunction(()=>a.tabs.items.length===2);return{labels:await p.locator('[role=tab]').allTextContents()};
});
await test('new-tab-keeps-history-selection-view-and-independent-undo',async()=>{
 const r=await p.evaluate(async()=>{add('A');const first=a.tabs.active,tid=[...a.doc.texts.keys()][0];a.editor.sel.texts.add(tid);a.editor.zoom=3.5;a.editor.pan={x:123,y:456};await a.newDoc();add('B');const second=a.tabs.active;a.history.undo();const bEmpty=a.doc.isEmpty();a.tabs.activate(first);return{bEmpty,text:[...a.doc.texts.values()][0].text,sel:[...a.editor.sel.texts],zoom:a.editor.zoom,pan:a.editor.pan,undo:a.history.canUndo(),dirty:hostDirty,count:a.tabs.items.length,secondEmpty:second.doc.isEmpty()};});assert.equal(r.text,'A');assert(r.bEmpty&&r.undo&&r.dirty&&r.secondEmpty);assert.equal(r.sel.length,1);assert.equal(r.zoom,3.5);assert.deepEqual(r.pan,{x:123,y:456});return r;
});
await test('click-tab-commits-live-canvas-text-without-lost-click',async()=>{
 await p.evaluate(async()=>{add('旧文字');window.first=a.tabs.active;await a.newDoc();window.second=a.tabs.active;a.tabs.activate(first);a.editor.editText([...a.doc.texts.keys()][0]);});
 const input=p.locator('.canvas-wrap textarea.text-edit');await input.fill('键入后直接切换');await p.locator('[data-tab-id="'+await p.evaluate(()=>second.id)+'"]').click();assert(await p.evaluate(()=>a.tabs.active===second));assert.equal(await p.evaluate(()=>[...first.doc.texts.values()][0].text),'键入后直接切换');return{committed:true};
});
await test('save-receipt-belongs-to-background-tab',async()=>{
 await p.evaluate(async()=>{add('A');window.first=a.tabs.active;Object.defineProperty(be,'desktop',{get:()=>true});be.saveFile=req=>{window.payload=req;return new Promise(r=>window.finishSave=r)};window.save=a.saveAs();await new Promise(r=>setTimeout(r,0));await a.newDoc();add('B');window.second=a.tabs.active;});
 await p.evaluate(async()=>{finishSave('C:/tests/A-saved.chemdoc');await save;});
 const r=await p.evaluate(()=>({first:{name:first.fileName,path:first.filePath,dirty:first.dirty},second:{name:a.fileName,dirty:a.dirty,text:[...a.doc.texts.values()][0].text},hostDirty,serialized:JSON.parse(payload.data).texts[0].text}));assert.equal(r.first.path,'C:/tests/A-saved.chemdoc');assert(!r.first.dirty);assert(r.second.dirty&&r.hostDirty);assert.equal(r.second.text,'B');assert.equal(r.serialized,'A');return r;
});
await test('save-late-edit-and-newer-save-as-receipts',async()=>{
 const r=await p.evaluate(async()=>{add('initial');Object.defineProperty(be,'desktop',{get:()=>true});let resolvers=[];be.saveFile=req=>new Promise(r=>resolvers.push(r));const one=a.saveAs();await new Promise(r=>setTimeout(r,0));add('late');const two=a.saveAs();resolvers[0]('C:/tests/old.chemdoc');await one;await new Promise(r=>setTimeout(r,0));const before=a.filePath;add('later');resolvers[1]('C:/tests/new.chemdoc');await two;return{before,path:a.filePath,dirty:a.dirty,texts:a.doc.texts.size};});assert.equal(r.before,'C:/tests/old.chemdoc');assert.equal(r.path,'C:/tests/new.chemdoc');assert(r.dirty);assert.equal(r.texts,3);return r;
});
await test('pending-paste-switch-away-and-back-refuses',async()=>{
 const r=await p.evaluate(async()=>{add('A');const first=a.tabs.active;be.paste=()=>new Promise(r=>window.complete=r);const task=a.paste();await a.newDoc();a.tabs.activate(first);complete({text:'CC'});await task;return{atoms:a.doc.atoms.size,text:a.doc.texts.size,toasts:document.getElementById('toasts').textContent};});assert.equal(r.atoms,0);assert.equal(r.text,1);assert.match(r.toasts,/没有粘贴/);return r;
});
await test('naming-switch-away-and-back-rejects-late-result',async()=>{
 const r=await p.evaluate(async()=>{const atom=a.doc.addAtom(0,0,{el:'C'});a.editor.sel.atoms.add(atom.id);a.doc.touch();const first=a.tabs.active;a.namer.nameGroup=()=>new Promise(r=>window.completeName=r);const task=a.generateNames('en');await new Promise(r=>setTimeout(r,0));await a.newDoc();a.tabs.activate(first);completeName({ok:true,name:'late-name',version:12,engine:'OpenDraw 1.0.35'});const result=await task;return{result,texts:a.doc.texts.size};});assert.equal(r.texts,0);assert.equal(r.result,'stopped');return r;
});
await test('inactive-autorecovery-captures-own-document',async()=>{
 const r=await p.evaluate(async()=>{add('备份A');const one=a.tabs.active;const save=a.writeAutosave();await a.newDoc();add('备份B');const two=a.tabs.active;await a.writeAutosave();await save;await a.recQueue;const list=await rs.list();const copies=[];for(const owner of [one,two]){const m=list.find(m=>m.session===owner.recSession);copies.push({session:m.session,text:JSON.parse(await rs.get(m.id)).texts[0].text});}return copies;});assert.deepEqual(r.map(x=>x.text),['备份A','备份B']);assert.notEqual(r[0].session,r[1].session);return r;
});
await test('close-tab-cancel-discard-and-backup',async()=>{
 await p.evaluate(async()=>{add('未保存');window.first=a.tabs.active;await a.newDoc();window.second=a.tabs.active;window.closing=a.tabs.close(first);});
 await button('取消').click();assert.equal(await p.evaluate(async()=>{await closing;return a.tabs.items.length}),2);
 await p.evaluate(()=>{window.closing=a.tabs.close(first)});await button('不保存').click();const r=await p.evaluate(async()=>{await closing;await a.recQueue;return{count:a.tabs.items.length,remaining:a.tabs.active===second,recovery:(await rs.list()).filter(m=>m.session===first.recSession).map(m=>m.state)};});assert.equal(r.count,1);assert(r.remaining);assert(r.recovery.every(v=>v==='discarded')&&r.recovery.length);return r;
});
await test('empty-but-modified-document-still-prompts',async()=>{
 await p.evaluate(()=>{add('delete');a.history.run(()=>{a.doc.texts.clear();a.doc.touch()});window.closing=a.tabs.close();});await button('取消').click();assert.equal(await p.evaluate(async()=>{await closing;return a.tabs.items.length}),1);assert(await p.evaluate(()=>a.dirty));return{dirtyEmptyProtected:true};
});
await test('window-close-checks-inactive-dirty-tabs-cancel-keeps-all',async()=>{
 await p.evaluate(async()=>{add('A');await a.newDoc();add('B');await a.newDoc();window.closing=a.requestClose();});await button('不保存').click();await button('取消').click();const r=await p.evaluate(async()=>{await closing;return{count:a.tabs.items.length,quit:!!window.quit,locked:a.ui.editLocked,dirty:a.tabs.items.filter(t=>t.dirty).length}});assert.equal(r.count,3);assert.equal(r.dirty,2);assert(!r.quit&&!r.locked);return r;
});
await test('save-failure-cancels-close',async()=>{
 await p.evaluate(()=>{add('留住');be.saveFile=async()=>{throw Error('simulated disk error')};window.closing=a.tabs.close();});await button('保存').click();const r=await p.evaluate(async()=>{await closing;return{count:a.tabs.items.length,dirty:a.dirty,locked:a.ui.editLocked,quit:!!window.quit}});assert.equal(r.count,1);assert(r.dirty&&!r.locked&&!r.quit);return r;
});
await test('close-clean-last-tab-keeps-usable-blank',async()=>{await p.keyboard.press('Control+w');await frame();assert.equal(await p.locator('[role=tab]').count(),1);assert(await p.evaluate(()=>a.doc.isEmpty()&&!a.dirty));await p.keyboard.press('Control+n');assert.equal(await p.locator('[role=tab]').count(),2);return{count:2};});
await test('save-blocklist-includes-other-tabs-only',async()=>{
 const r=await p.evaluate(async()=>{const d=new D();d.addText(0,0,'source');a.loadFileData({Name:'A.chemdoc',Path:'C:/tests/A.chemdoc',Text:JSON.stringify(d.toJSON())});a.loadFileData({Name:'B.chemdoc',Path:'C:/tests/B.chemdoc',Text:JSON.stringify(d.toJSON())});be.saveFile=async req=>{window.req=req;return ''};await a.saveAs();return req.blockedPaths;});assert(r.includes('C:/tests/A.chemdoc'));assert(!r.includes('C:/tests/B.chemdoc'));return r;
});
await test('save-as-releases-original-path-for-reopen-and-save',async()=>{
 const r=await p.evaluate(async()=>{Object.defineProperty(be,'desktop',{get:()=>true});const d=new D();d.addText(0,0,'source');const data=JSON.stringify(d.toJSON());be.readFile=async path=>({Name:path.split('/').pop(),Path:path,Text:data});await a.openPaths(['C:/tests/A.chemdoc']);const first=a.tabs.active;be.saveFile=async req=>req.path||'C:/tests/B.chemdoc';await a.saveAs();await a.openRecent('C:/tests/A.chemdoc');add('A changed');let blocked;be.saveFile=async req=>{blocked=req.blockedPaths;if(blocked.includes(req.path))throw Error('other tab owns original');return req.path};const saved=await a.save();return{saved,tabs:a.tabs.items.length,firstPath:first.filePath,firstSource:first.sourcePath,path:a.filePath,dirty:a.dirty,blocked};});assert(r.saved&&!r.dirty);assert.equal(r.tabs,2);assert.equal(r.firstPath,'C:/tests/B.chemdoc');assert.equal(r.firstSource,r.firstPath);assert.equal(r.path,'C:/tests/A.chemdoc');assert(!r.blocked.includes(r.path));assert(r.blocked.includes(r.firstPath));return r;
});
await test('import-source-protected-until-successful-save-as',async()=>{
 const r=await p.evaluate(async()=>{Object.defineProperty(be,'desktop',{get:()=>true});add('imported');const imported=a.tabs.active;imported.sourcePath='C:/tests/source.mol';await a.newDoc();let blocked;be.saveFile=async req=>{blocked=req.blockedPaths;return ''};await a.saveAs();const protectedBefore=blocked.includes(imported.sourcePath);a.tabs.activate(imported);await a.saveAs();const afterCancel=imported.sourcePath;be.saveFile=async()=>{throw Error('disk failure')};await a.saveAs();const afterFailure=imported.sourcePath;be.saveFile=async()=> 'C:/tests/imported.chemdoc';await a.saveAs();return{protectedBefore,afterCancel,afterFailure,afterSave:imported.sourcePath};});assert(r.protectedBefore);assert.equal(r.afterCancel,'C:/tests/source.mol');assert.equal(r.afterFailure,r.afterCancel);assert.equal(r.afterSave,'C:/tests/imported.chemdoc');return r;
});
await test('tab-overflow-keyboard-wrap-and-active-visible',async()=>{
 await p.setViewportSize({width:960,height:600});await p.evaluate(async()=>{for(let i=0;i<34;i++)await a.newDoc();});assert.equal(await p.locator('[role=tab]').count(),32);await p.keyboard.press('Control+Tab');assert.equal(await p.evaluate(()=>a.tabs.active.id),1);await p.keyboard.press('Control+Shift+Tab');const id=await p.evaluate(()=>a.tabs.active.id);const b=p.locator(`[data-tab-id="${id}"]`);await b.focus();await p.keyboard.press('Home');assert.equal(await p.evaluate(()=>a.tabs.active.id),1);const box=await p.locator('.document-tab.active').boundingBox();assert(box.x>=0&&box.x+box.width<=960);await p.screenshot({path:out+'.tabs.png'});return{count:32,activeVisible:box};
});
await test('control-tab-from-live-text-commits-and-switches',async()=>{
 await p.evaluate(async()=>{add('old');window.first=a.tabs.active;await a.newDoc();window.second=a.tabs.active;a.tabs.activate(first);a.editor.editText([...a.doc.texts.keys()][0]);});
 await p.locator('.inplace-edit').fill('Ctrl Tab 输入');await p.keyboard.press('Control+Tab');
 assert(await p.evaluate(()=>a.tabs.active===second));assert.equal(await p.evaluate(()=>[...first.doc.texts.values()][0].text),'Ctrl Tab 输入');return{committed:true};
});
await test('cut-completed-after-tab-switch-does-not-delete',async()=>{
 await p.evaluate(()=>{add('剪切保留');a.editor.selectAll();window.first=a.tabs.active;be.copy=()=>new Promise(r=>window.finishCopy=r);window.cutting=a.copy(true);});
 await p.waitForFunction(()=>window.finishCopy);await p.evaluate(async()=>{await a.newDoc();a.tabs.activate(first);finishCopy();await cutting;});
 assert.equal(await p.evaluate(()=>a.doc.texts.size),1);assert.match(await p.locator('#toasts').innerText(),/原内容已保留/);return{kept:true};
});
await test('window-close-saves-each-document-before-quit',async()=>{
 await p.evaluate(async()=>{add('A');await a.newDoc();add('B');window.saved=[];be.saveFile=async req=>{saved.push(JSON.parse(req.data).texts[0].text);return req.defaultName};window.closing=a.requestClose();});
 await button('保存').click();await button('保存').click();const r=await p.evaluate(async()=>{await closing;return{saved,quit:!!window.quit,dirty:hostDirty}});assert.deepEqual(r.saved,['A','B']);assert(r.quit&&!r.dirty);return r;
});
await test('restore-recovery-opens-new-tab-and-keeps-current',async()=>{
 const r=await p.evaluate(async()=>{add('原标签');const first=a.tabs.active;await a.writeAutosave();await a.recQueue;const meta=(await rs.list()).find(m=>m.session===first.recSession);const ok=await a.restoreRecovery(meta);return{ok,tabs:a.tabs.items.length,original:[...first.doc.texts.values()][0].text,current:[...a.doc.texts.values()][0].text,dirty:a.dirty}});assert(r.ok&&r.dirty);assert.equal(r.tabs,2);assert.equal(r.original,r.current);return r;
});
await test('late-file-read-after-close-is-not-opened',async()=>{
 await p.evaluate(()=>{be.readFile=()=>new Promise(r=>window.finishRead=r);window.reading=a.openPaths(['C:/tests/late.chemdoc']);});await p.waitForFunction(()=>window.finishRead);
 const r=await p.evaluate(async()=>{await a.requestClose();finishRead({Name:'late.chemdoc',Path:'C:/tests/late.chemdoc',Text:JSON.stringify(new D().toJSON())});await reading;return{quit:!!window.quit,tabs:a.tabs.items.length,name:a.fileName}});assert(r.quit);assert.equal(r.name,'未命名');assert.equal(r.tabs,1);return r;
});
await test('restore-recovery-cannot-fit-another-tab',async()=>{
 await p.evaluate(async()=>{add('A');window.first=a.tabs.active;await a.writeAutosave();await a.recQueue;window.meta=(await rs.list()).find(m=>m.session===first.recSession)});await frame();
 const r=await p.evaluate(async()=>{a.editor.zoom=3.25;a.editor.pan={x:111,y:222};await a.restoreRecovery(meta);a.tabs.activate(first);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return{zoom:a.editor.zoom,pan:a.editor.pan,active:a.tabs.active===first}});assert(r.active);assert.equal(r.zoom,3.25);assert.deepEqual(r.pan,{x:111,y:222});return r;
});
await test('recovery-list-recognizes-background-open-tab',async()=>{
 await p.evaluate(async()=>{add('A');a.fileName='后台测试A';await a.writeAutosave();await a.recQueue;await a.newDoc();add('B');await a.writeAutosave();await a.recQueue;await a.ui.showRecovery()});
 const row=p.locator('.rv-row').filter({has:p.locator('.rv-name',{hasText:'后台测试A'})});assert.equal(await row.getByRole('button',{name:'删除',exact:true}).count(),0);assert.match(await row.innerText(),/正在编辑/);return{backgroundProtected:true};
});
await test('browser-quota-never-evicts-open-or-closed-backups',async()=>{
 const r=await p.evaluate(async()=>{add('A');const first=a.tabs.active;await a.newDoc();add('B');const second=a.tabs.active;let writes=0,removed=[];Object.defineProperty(rs,'onDisk',{get:()=>false});rs.list=async()=>[{id:'open-a',session:first.recSession},{id:'current-b',session:second.recSession},{id:'old-closed',session:'closed'}];rs.put=async()=>{if(++writes===1)throw Error('quota')};rs.change=async(row,fields=null)=>{if(fields===null)removed.push(row?.id);return true};let failed=false;try{await a.putCopy({id:'new-b',session:second.recSession},'{}')}catch(e){failed=e.message==='quota'}return{writes,removed,failed}});assert(r.failed);assert.deepEqual(r.removed,[]);assert.equal(r.writes,1);return r;
});
await test('open-at-tab-limit-can-reuse-clean-blank',async()=>{
 const r=await p.evaluate(async()=>{for(let i=1;i<32;i++)await a.newDoc();const last=a.tabs.active;const d=new D();d.addText(0,0,'第32页');be.readFile=async path=>({Name:'limit.chemdoc',Path:path,Text:JSON.stringify(d.toJSON())});await a.openPaths(['C:/limit.chemdoc']);return{count:a.tabs.items.length,same:a.tabs.active===last,text:[...a.doc.texts.values()][0]?.text}});assert.equal(r.count,32);assert(r.same);assert.equal(r.text,'第32页');return r;
});
await test('file-open-preserves-uncommitted-new-text',async()=>{
 await p.evaluate(()=>{window.first=a.tabs.active;a.history.begin();const t=a.doc.addText(0,0,'');a.history.pending.newText=t.id;a.editor.editText(t.id,true)});await p.locator('.inplace-edit').fill('打开时保留输入');
 const r=await p.evaluate(async()=>{const d=new D();d.addText(0,0,'新文件');a.loadFileData({Name:'new.chemdoc',Path:'C:/new.chemdoc',Text:JSON.stringify(d.toJSON())});return{tabs:a.tabs.items.length,first:[...first.doc.texts.values()].map(t=>t.text),dirty:first.dirty,current:[...a.doc.texts.values()][0].text}});assert.equal(r.tabs,2);assert(r.dirty);assert.deepEqual(r.first,['打开时保留输入']);assert.equal(r.current,'新文件');return r;
});
await test('inspector-record-input-control-tab-commits-and-switches',async()=>{
 await p.evaluate(async()=>{a.history.run(()=>{window.aid=a.doc.addAtom(0,0,{el:'C'}).id});window.first=a.tabs.active;await a.newDoc();window.second=a.tabs.active;a.tabs.activate(first);a.editor.selectFragment(aid);a.ui.refresh()});
 await p.getByRole('textbox',{name:'记录名',exact:true}).fill('侧栏输入保留');await p.keyboard.press('Control+Tab');const r=await p.evaluate(()=>({switched:a.tabs.active===second,names:[...first.doc.records.values()].map(r=>r.name)}));assert(r.switched);assert(r.names.includes('侧栏输入保留'));return r;
});
await test('actual-browser-quota-preserves-old-live-copies-and-reports-failure',async()=>{
 const r=await p.evaluate(async()=>{const owners=[];for(let i=0;i<3;i++){if(i)await a.newDoc();a.history.run(()=>{const rec=a.doc.addRecord('large-'+i,Array.from({length:7},(_,j)=>['field'+j,'x'.repeat(100000)]));a.doc.addAtom(0,0,{el:'C',rec:rec.id})});owners.push(a.tabs.active);await a.writeAutosave();await a.recQueue;}const list=await rs.list();return{onDisk:rs.onDisk,present:owners.map(o=>list.some(m=>m.session===o.recSession)),dirty:owners.map(o=>o.dirty),toast:document.getElementById('toasts').textContent}});assert(!r.onDisk);assert.deepEqual(r.present,[true,true,false]);assert(r.dirty.every(Boolean));assert.match(r.toast,/自动备份失败.*恢复空间不足/);return r;
});
await test('embedded-object-keeps-single-document-mode',async()=>{
 await p.evaluate(async()=>{a.startEmbedded({Active:true,Session:'test',HostApp:'PowerPoint',HostDoc:'synthetic',Doc:JSON.stringify(a.doc.toJSON())});await a.newDoc();});assert(await p.locator('#documentTabs').isHidden());assert.equal(await p.evaluate(()=>a.tabs.items.length),1);return{tabsHidden:true};
});
})().catch(e=>result.fatal=e.stack).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));result.sourceAfter=hash();result.sourceUnchanged=JSON.stringify(result.sourceBefore)===JSON.stringify(result.sourceAfter);result.counts={pass:result.tests.filter(t=>t.status==='pass').length,fail:result.tests.filter(t=>t.status==='fail').length};fs.writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({counts:result.counts,errors:result.errors,fatal:result.fatal}));process.exitCode=result.fatal||result.counts.fail||result.errors.length||!result.sourceUnchanged?1:0;});
