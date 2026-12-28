const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require('playwright');
const S=path.resolve(process.argv[2]),R=path.resolve(process.argv[3]),D=path.join(S,'frontend/dist'),OUT=path.join(R,'independent-tabs-v2.json');fs.mkdirSync(R,{recursive:true});if(fs.existsSync(OUT))throw Error('existing evidence protected');
const hash=()=>Object.fromEntries(['index.html','css/app.css',...fs.readdirSync(path.join(D,'js')).filter(n=>n.endsWith('.js')).map(n=>'js/'+n)].map(n=>[n,crypto.createHash('sha256').update(fs.readFileSync(path.join(D,n))).digest('hex')]));
const result={scope:'Audit only; isolated actual frontend in headless Edge, synthetic structures, delayed mocked backend and no desktop/Office/native clipboard/file picker/system association.',source:S,sourceBefore:hash(),tests:[],errors:[]};let server,browser,ctx,p,origin;
async function fresh(){await ctx?.close();ctx=await browser.newContext({locale:'zh-CN',viewport:{width:960,height:600}});await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());p=await ctx.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>result.errors.push(e.stack));await p.goto(origin);await p.waitForFunction(()=>window.__app?.tabs?.items);await p.evaluate(async()=>{await document.fonts.ready;window.a=__app;window.be=(await import('./js/backend.js')).backend;window.D=(await import('./js/model.js')).Doc;a.ui.closeModal();be.setDirty=v=>window.hostDirty=v;be.forceQuit=()=>window.quit=true;window.add=(text)=>a.history.run(()=>a.doc.addText(0,0,text));});}
async function record(name,fn){try{await fresh();const detail=await fn();result.tests.push({name,status:'completed',detail});console.log('DONE',name)}catch(e){result.tests.push({name,status:'harness-or-assertion-failure',error:e.stack});console.error('FAIL',name,e.message)}fs.writeFileSync(OUT+'.progress.json',JSON.stringify(result,null,2));}
(async()=>{
server=http.createServer((req,res)=>{const f=path.resolve(D,decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/,'')||'index.html');if(!f.startsWith(D+path.sep)){res.writeHead(403);return res.end()}fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'})[path.extname(f)]||'application/octet-stream'});res.end(e?'missing':b)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,chromiumSandbox:true});
await record('last-naming-locate-after-return-to-same-tab',async()=>{
 await p.evaluate(async()=>{a.history.run(()=>{a.doc.addAtom(0,0,{el:'Fe'});a.doc.addAtom(100,0,{el:'Fe'})});window.first=a.tabs.active;window.firstDoc=a.doc;window.ids=[...a.doc.atoms.keys()];await a.generateNames('en',ids);});
 await p.getByRole('button',{name:'详情',exact:true}).click();await p.evaluate(()=>a.editor.clearSelection());await p.getByRole('button',{name:'定位',exact:true}).first().click();const before=await p.evaluate(()=>({epoch:a.docEpoch,selected:[...a.editor.sel.atoms],hasLast:a.hasLastNaming(),doc:a.doc===firstDoc}));
 assert.equal(before.selected.length,1);
 await p.evaluate(async()=>{await a.newDoc();window.second=a.tabs.active;add('B unchanged');a.tabs.activate(first);a.editor.clearSelection();a.showLastNaming('en')});
 await p.getByRole('button',{name:'详情',exact:true}).click();await p.getByRole('button',{name:'定位',exact:true}).first().click();
 const after=await p.evaluate(()=>({epoch:a.docEpoch,storedEpoch:a.lastNaming.epoch,selected:[...a.editor.sel.atoms],hasLast:a.hasLastNaming(),sameDoc:a.doc===firstDoc,unchangedAtoms:[...a.doc.atoms.keys()],toasts:[...document.querySelectorAll('#toasts .toast-msg')].map(e=>e.textContent),secondText:[...second.doc.texts.values()].map(t=>t.text)}));
 await p.waitForFunction(()=>[...document.querySelectorAll('.toast')].every(e=>getComputedStyle(e).opacity==='1'));await p.screenshot({path:path.join(R,'locate-return-same-tab-stable.png')});
 await p.evaluate(async()=>{document.getElementById('toasts').replaceChildren();await a.generateNames('en',ids);a.editor.clearSelection()});await p.getByRole('button',{name:'详情',exact:true}).click();await p.getByRole('button',{name:'定位',exact:true}).first().click();const regenerated=await p.evaluate(()=>({selected:[...a.editor.sel.atoms],toasts:[...document.querySelectorAll('#toasts .toast-msg')].map(e=>e.textContent)}));assert.equal(regenerated.selected.length,1);
 assert.equal(after.selected.length,1);assert(after.sameDoc);assert.deepEqual(after.secondText,['B unchanged']);return{before,after,regenerated,observation:after.selected.length===0&&after.toasts.includes('已换了文档，无法定位')?'confirmed stale locator after returning to same unmodified tab':'not reproduced'};
});
await record('save-away-back-live-edit-remains-dirty',async()=>{
 await p.evaluate(async()=>{add('A old');window.first=a.tabs.active;window.tid=[...a.doc.texts.keys()][0];Object.defineProperty(be,'desktop',{get:()=>true});be.saveFile=req=>{window.payload=req;return new Promise(r=>window.resolveSave=r)};window.saving=a.saveAs();await new Promise(r=>setTimeout(r,0));await a.newDoc();add('B');window.second=a.tabs.active;a.tabs.activate(first);a.editor.editText(tid)});
 await p.locator('.inplace-edit').fill('A latest active input');
 const r=await p.evaluate(async()=>{resolveSave('C:/synthetic/A.chemdoc');await saving;return{savedText:JSON.parse(payload.data).texts[0].text,currentText:[...first.doc.texts.values()][0].text,path:first.filePath,dirty:first.dirty,otherText:[...second.doc.texts.values()][0].text,otherPath:second.filePath,otherDirty:second.dirty}});
 assert.equal(r.savedText,'A old');assert.equal(r.currentText,'A latest active input');assert(r.dirty&&r.otherDirty);assert.equal(r.otherPath,'');assert.equal(r.otherText,'B');return r;
});
await record('pending-import-away-and-back-refuses',async()=>{
 const r=await p.evaluate(async()=>{add('A');const first=a.tabs.active;be.openFile=()=>new Promise(r=>window.finishOpen=r);const task=a.importFile();await new Promise(r=>setTimeout(r,0));await a.newDoc();add('B');const second=a.tabs.active;a.tabs.activate(first);const d=new D();d.addAtom(0,0,{el:'O'});finishOpen({Name:'synthetic.chemdoc',Text:JSON.stringify(d.toJSON())});await task;return{atoms:first.doc.atoms.size,text:[...first.doc.texts.values()][0].text,other:[...second.doc.texts.values()][0].text,toasts:document.getElementById('toasts').textContent}});
 assert.equal(r.atoms,0);assert.equal(r.text,'A');assert.equal(r.other,'B');assert.match(r.toasts,/文档已更改，导入已取消/);return r;
});
await record('background-pending-save-keeps-tabs-editable-until-close-retry',async()=>{
 await p.evaluate(async()=>{add('A snapshot');window.first=a.tabs.active;Object.defineProperty(be,'desktop',{get:()=>true});be.saveFile=req=>{window.payload=req;return new Promise(r=>window.finishSave=r)};window.saving=a.saveAs();await new Promise(r=>setTimeout(r,0));await a.newDoc();add('B retained');window.second=a.tabs.active});
 const waiting=await p.evaluate(async()=>({closed:await a.tabs.close(first),ownsA:a.tabs.owns(first),stillB:a.tabs.active===second,locked:a.ui.editLocked||a.tabs.busy}));
 assert.deepEqual(waiting,{closed:false,ownsA:true,stillB:true,locked:false});
 const r=await p.evaluate(async()=>{finishSave('C:/synthetic/closed-A.chemdoc');await saving;await a.tabs.close(first);return{ownsA:a.tabs.owns(first),currentB:a.tabs.active===second,activeText:[...a.doc.texts.values()][0].text,path:a.filePath,dirty:a.dirty,tabs:a.tabs.items.length,saved:JSON.parse(payload.data).texts[0].text,ownerPath:first.filePath}});
 assert(!r.ownsA&&r.currentB&&r.dirty);assert.equal(r.tabs,1);assert.equal(r.path,'');assert.equal(r.activeText,'B retained');assert.equal(r.saved,'A snapshot');assert.equal(r.ownerPath,'C:/synthetic/closed-A.chemdoc');return r;
});
await record('inactive-close-cancel-preserves-live-input-and-binding',async()=>{
 await p.evaluate(async()=>{add('A');window.first=a.tabs.active;await a.newDoc();add('B before');window.second=a.tabs.active;window.tid=[...a.doc.texts.keys()][0];a.editor.editText(tid)});
 await p.locator('.inplace-edit').fill('B committed on background close');await p.locator('.tab-close[data-close-id="1"]').click();await p.getByRole('button',{name:'取消',exact:true}).click();
 const r=await p.evaluate(()=>({count:a.tabs.items.length,active:first===a.tabs.active,otherText:second.doc.texts.get(tid).text,otherDirty:second.dirty,locked:a.ui.editLocked,modal:!!a.ui.modal}));
 assert.equal(r.count,2);assert(r.active&&r.otherDirty&&!r.locked&&!r.modal);assert.equal(r.otherText,'B committed on background close');return r;
});

for(const lang of ['en','zh'])for(const scenario of ['other-tab-same-ids','return','changed','deleted','undo','new-session','closed','modal'])await record('locator/'+lang+'/'+scenario,async()=>{
 const r=await p.evaluate(async({lang,scenario})=>{
  a.history.run(()=>{a.doc.addAtom(0,0,{el:'Fe'});a.doc.addAtom(100,0,{el:'Fe'})});
  const owner=a.tabs.active,ids=[...a.doc.atoms.keys()];await a.generateNames(lang,ids);
  const locate=a.lastNaming.by[lang].detail[0].locate;
  const messages=[];a.ui.toast=(s)=>{messages.push(s);return document.createElement('div')};
  let survivor=null;
  if(['other-tab-same-ids','return','closed'].includes(scenario)){
   await a.newDoc();a.history.run(()=>{a.doc.addAtom(0,0,{el:'Fe'});a.doc.addAtom(100,0,{el:'Fe'})});survivor=a.tabs.active;
   if(scenario==='return')a.tabs.activate(owner);
   if(scenario==='closed')a.tabs.items=a.tabs.items.filter(t=>t!==owner);
  }
  if(['changed','undo'].includes(scenario)){a.history.run(()=>{a.doc.atoms.get(ids[0]).el='Co';a.doc.touch()});if(scenario==='undo')a.history.undo();}
  if(scenario==='deleted')a.history.run(()=>{a.doc.atoms.delete(ids[0]);a.doc.touch()});
  if(scenario==='new-session'){const d=D.fromJSON(a.doc.toJSON());a.replaceDoc(d);}
  if(scenario==='modal'){const mask=document.createElement('div');mask.className='modal-back';document.body.appendChild(mask);}
  a.editor.clearSelection();locate();return{selected:[...a.editor.sel.atoms],messages,activeOwner:a.tabs.active===owner,atoms:a.doc.atoms.size,firstElement:[...a.doc.atoms.values()][0]?.el,survivorAtoms:survivor?.doc.atoms.size};
 },{lang,scenario});
 const shouldLocate=['return','undo'].includes(scenario);assert.equal(r.selected.length,shouldLocate?1:0);
 if(!shouldLocate)assert.equal(r.messages.length,1);
 if(scenario==='other-tab-same-ids')assert.equal(r.survivorAtoms,2);
 if(scenario==='undo')assert.equal(r.firstElement,'Fe');return r;
});

})().catch(e=>{result.fatal=e.stack;console.error(e.stack)}).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));result.sourceAfter=hash();result.sourceUnchanged=JSON.stringify(result.sourceBefore)===JSON.stringify(result.sourceAfter);result.counts={completed:result.tests.filter(t=>t.status==='completed').length,harnessOrAssertionFailure:result.tests.filter(t=>t.status!=='completed').length};fs.writeFileSync(OUT,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({counts:result.counts,errors:result.errors,fatal:result.fatal,sourceUnchanged:result.sourceUnchanged}));process.exitCode=result.fatal||result.counts.harnessOrAssertionFailure||result.errors.length?1:0;});

