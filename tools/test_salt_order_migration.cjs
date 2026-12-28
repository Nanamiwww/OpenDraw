// Actual old 1.0.27 App-generated fixture, then current isolated application
// load/output/regeneration tests. No desktop, native clipboard or Office.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const arg=n=>{const i=process.argv.indexOf(n);return i<0?null:process.argv[i+1];};
const make=process.argv.includes('--make-fixture'),root=path.resolve(make?arg('--baseline-root'):path.join(__dirname,'../frontend/dist')),out=arg('--out')?path.resolve(arg('--out')):null;
const separator=process.argv.includes('--zh-separator');
const fixtureFile=path.join(__dirname,separator?'fixtures/actual127-zh-salt-separator.chemdoc':'fixtures/actual127-mixed-cation-order.chemdoc');
if(out)fs.mkdirSync(out,{recursive:true});
const wrong=separator?'四氟硼酸 1-乙基-3-甲基-1H-咪唑-3-正离子':'N,N,N-trimethylmethanaminium sodium bromide chloride',correct=separator?'四氟硼酸-1-乙基-3-甲基-1H-咪唑-3-正离子':'sodium N,N,N-trimethylmethanaminium bromide chloride';
const report={scope:'B: local headless real App and saved fixture. Native backend/clipboard/Office intercepted; external network blocked.',makeFixture:make,sourceRoot:root,tests:[],errors:[]};
let server,browser,context,page,origin,fixture;
async function fresh(cold=false,data=fixture){
 await context?.close();context=await browser.newContext({locale:'zh-CN',viewport:{width:1360,height:900}});await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await context.addInitScript(()=>{window.go={main:{App:{EmbedState:async()=>({Active:false}),GetStartupFile:async()=>null,OleStatus:async()=>({Supported:true,Registered:true,Current:true,ReadError:''}),CopyOle:async payload=>window.outputs.push({kind:'ole',...payload}),OfficeDiagState:async()=>({}),SetDirty:()=>{}}}};});
 let release;const gate=new Promise(r=>release=r);if(cold)await context.route('**/RDKit_minimal.wasm',async r=>{await gate;try{await r.continue();}catch{}});
 page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(origin);await page.waitForFunction(()=>window.__app?.ui?.toolButtons?.length);
 await page.evaluate(async({data,cold})=>{const {Doc}=await import('./js/model.js');if(!cold)await(await import('./js/rdkit.js')).loadRDKit('lib/');if(data){__app.replaceDoc(Doc.fromJSON(data));__app.editor.selectAll();__app.editor.fit();__app.ui.refresh();}const {backend}=await import('./js/backend.js');window.outputs=[];window.done=false;backend.saveFile=async o=>{outputs.push({kind:'save',...o});return o.defaultName;};backend.copy=async o=>outputs.push({kind:'copy',...o});backend.copyText=async text=>outputs.push({kind:'text',text});__app.ui.oleCopied=async()=>{};Object.defineProperty(backend,'desktop',{configurable:true,get:()=>true});},{data,cold});
 return()=>release();
}
const state=()=>page.evaluate(async()=>{const {nameStale,nameRuleCheckPending}=await import('./js/identity.js');return[...__app.doc.texts.values()].map(t=>({id:t.id,text:t.text,gen:t.gen,stale:nameStale(__app.doc,t),pending:nameRuleCheckPending(t,__app.doc)}));});
async function svgLabels() {
  return page.evaluate(() => {
    const xml = new DOMParser().parseFromString(outputs[0].data, 'image/svg+xml');
    if (xml.querySelector('parsererror') || xml.documentElement.localName !== 'svg') throw Error('Invalid SVG export');
    return [...xml.getElementsByTagNameNS('http://www.w3.org/2000/svg', 'text')].map(label => label.textContent);
  });
}
async function editCaption(id, source, replacement) {
  await page.evaluate(id => __app.editor.editText(id), id);
  const input = page.locator('.caption-editor').getByRole('textbox', {name:'编辑文字', exact:true});
  assert.equal(await input.inputValue(), source);
  assert.ok(await input.evaluate(el => el === window.__app.editor.editing.input));
  await input.fill(replacement);
  await input.press('Control+Enter');
  await page.waitForFunction(() => !__app.editor.editing);
}
async function run(op){await page.evaluate(op=>{done=false;const a=__app,p=op.startsWith('export:')?a.exportAs(op.slice(7),{selection:false}):op==='copy'?a.copy(false):op==='cut'?a.copy(true):op==='svg'?a.copyAs('svg'):a.copyOle();Promise.resolve(p).then(()=>done=true);},op);}
async function warning(){await page.locator('.dialog').waitFor();const s=await page.locator('.dialog').textContent();assert(s.includes('名称已过期')&&s.includes('按旧版规则'));return s;}
async function choose(name){await page.locator('.dialog').getByRole('button',{name,exact:true}).click();await page.waitForFunction(()=>done);}
async function test(name,fn){try{await fresh();report.tests.push({name,status:'pass',detail:await fn()});console.log('PASS '+name);}catch(e){report.tests.push({name,status:'fail',error:e.stack});console.error('FAIL '+name+' '+e.message);}}
(async()=>{
 server=http.createServer((q,r)=>{const rel=decodeURIComponent(new URL(q.url,'http://local').pathname).replace(/^\/+/, '')||'index.html',p=path.resolve(root,rel);if(!p.startsWith(root+path.sep)){r.writeHead(403);r.end();return;}fs.readFile(p,(e,b)=>{r.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.css':'text/css','.html':'text/html','.wasm':'application/wasm'}[path.extname(p)]||'application/octet-stream')});r.end(e?'missing':b);});});await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu']});
 if(make){
  assert(!fs.existsSync(fixtureFile),'preserve existing fixture; generate another name instead');await fresh(false,null);
  const data=await page.evaluate(async({wrong,separator})=>{const {Doc}=await import('./js/model.js'),io=await import('./js/io.js'),d=new Doc();for(const [i,s]of [separator?'CCn1cc[n+](C)c1.F[B-](F)(F)F':'[Na+].C[N+](C)(C)C.[Br-].[Cl-]','CC(=O)[O-].[Na+]','[K+].[Na+].[Cl-].[Cl-]'].entries()){const m=io.smilesToMol(s);for(const a of m.atoms){a.x+=i*300;}io.addMolToDoc(d,m,{});}d.addText(0,300,wrong);__app.replaceDoc(d);__app.editor.selectAll();await __app.generateNames('en');await __app.generateNames('zh');return __app.doc.toJSON();},{wrong,separator});
  const bad=data.texts.find(t=>t.gen&&t.text===wrong);assert(bad&&bad.gen.ver===6&&bad.gen.eng==='OpenDraw 1.0.27');assert(data.texts.filter(t=>t.gen).length>=3);
  fs.writeFileSync(fixtureFile,JSON.stringify(data,null,2));report.fixture={path:fixtureFile,sha256:crypto.createHash('sha256').update(fs.readFileSync(fixtureFile)).digest('hex'),generated:data.texts.filter(t=>t.gen).map(t=>({text:t.text,version:t.gen.ver,engine:t.gen.eng})),baselineNamingSHA256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'js/naming.js'))).digest('hex'),baselineMainSHA256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'js/main.js'))).digest('hex')};return;
 }
 fixture=JSON.parse(fs.readFileSync(fixtureFile));
 await test('Ctrl+J checks the Office handler before the old-name choice and sends only approved text',async()=>{
   await page.evaluate(async()=>{
     await __app.ui.offerOleStartup();
     go.main.App.OleStatus=async()=>({Supported:true,Registered:true,Current:false,Missing:false,Path:'previous-version.exe'});
     __app.editor.svg.focus();
   });
   await page.keyboard.press('Control+j');
   const dialog=page.locator('.dialog');
   await dialog.getByText('改用此版本打开？',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>outputs.length),0);
   assert(!(await dialog.textContent()).includes('名称已过期'));
   await dialog.getByRole('button',{name:'保留原设置',exact:true}).click();
   await warning();
   assert.equal(await page.evaluate(()=>outputs.length),0);
   await dialog.getByRole('button',{name:'不含旧名称',exact:true}).click();
   await page.waitForFunction(()=>outputs.some(o=>o.kind==='ole'));
   const payload=await page.evaluate(()=>outputs[0]);
   for(const json of [payload.Doc,payload.Fragment]){
     const {texts}=JSON.parse(json);
     assert.equal(texts.filter(t=>t.text===wrong&&!t.gen).length,1);
     assert.equal(texts.filter(t=>t.text===wrong&&t.gen).length,0);
   }
   assert.equal(Buffer.from(payload.EMF,'base64').readUInt32LE(40),0x464d4520);
   assert.equal((await state()).filter(t=>t.stale==='rules').length,1);
   return {handlerFirst:true,oldNameConfirmed:true,editableObjectAndPreview:true};
 });
 await test('Ctrl+J with only the handwritten spelling selected copies it directly',async()=>{
   await page.evaluate(value=>{
     const ed=__app.editor;
     const note=[...__app.doc.texts.values()].find(t=>!t.gen&&t.text===value);
     ed.clearSelection(false); ed.sel.texts.add(note.id); ed.selectionChanged(); ed.svg.focus();
   },wrong);
   await page.keyboard.press('Control+j');
   await page.waitForFunction(()=>outputs.some(o=>o.kind==='ole') || !!__app.ui.modal);
   assert.equal(await page.locator('.dialog').count(),0);
   const payload=await page.evaluate(()=>outputs[0]);
   for(const json of [payload.Doc,payload.Fragment]){
     const drawing=JSON.parse(json);
     assert.equal(drawing.atoms.length,0);
     assert.deepEqual(drawing.texts.map(t=>[t.text,!!t.gen]),[[wrong,false]]);
   }
   return {handwrittenSelectionOnly:true};
 });
 await test('actual old 127 generated '+(separator?'Chinese separator':'English order')+' expires; adjacent controls and handwritten copy stay valid',async()=>{const all=await state(),bad=all.filter(t=>t.gen&&t.text===wrong);assert.equal(bad.length,1);assert.equal(bad[0].stale,'rules');assert(all.filter(t=>t.id!==bad[0].id).every(t=>t.stale===null));return all;});
 for(const op of ['export:svg','export:png','export:emf','export:cdxml','copy','cut','svg','ole'])await test(op+' waits for explicit old-name choice',async()=>{const before=await page.evaluate(()=>__app.doc.toJSON());await run(op);await warning();assert.equal(await page.evaluate(()=>outputs.length),0);await choose('取消');assert.equal(await page.evaluate(()=>outputs.length),0);assert.deepEqual(await page.evaluate(()=>__app.doc.toJSON()),before);return{cancelledBeforeOutput:true};});
 await test('SVG omits only generated wrong name, retaining handwritten spelling',async()=>{await run('export:svg');await warning();await choose('不含旧名称');const labels=await svgLabels();assert.equal(labels.filter(text=>text===wrong).length,1);assert(labels.includes('sodium acetate'));assert.equal((await state()).filter(t=>t.stale==='rules').length,1);return{sourceNotDeleted:true};});
 await test('explicit include permits stored old name only after warning',async()=>{await run('export:svg');await warning();await choose('包含旧名称');const labels=await svgLabels();assert.equal(labels.filter(text=>text===wrong).length,2);return{explicitChoice:true};});
 await test('regenerate, undo redo and save reopen retain exact status',async()=>{const t=(await state()).find(t=>t.gen&&t.text===wrong);await page.evaluate(id=>__app.regenerateNames([id]),t.id);await page.waitForFunction(correct=>!__app._naming&&[...__app.doc.texts.values()].some(t=>t.gen&&t.text===correct),correct);assert((await state()).every(t=>t.stale===null));await page.evaluate(()=>__app.history.undo());assert.equal((await state()).find(x=>x.id===t.id).stale,'rules');await page.evaluate(()=>__app.history.redo());const saved=await page.evaluate(()=>__app.doc.toJSON());await fresh(false,saved);assert((await state()).every(t=>t.stale===null));return{currentName:correct};});
 await test('manual edit becomes ordinary text, and unrelated edited text is not migrated',async()=>{const t=(await state()).find(t=>t.gen&&t.text===wrong);await editCaption(t.id,t.text,'reviewer text');const now=(await state()).find(x=>x.id===t.id);assert.equal(now.text,'reviewer text');assert(!now.gen&&now.stale===null);return now;});
 for(const [field,value]of [['ver',5],['ver',7],['eng','unrelated engine'],['lang',separator?'en':'zh']])await test('provenance control '+field+' '+value,async()=>{const t=(await state()).find(t=>t.gen&&t.text===wrong);await page.evaluate(({id,field,value})=>{__app.doc.texts.get(id).gen[field]=value;__app.doc.touch();},{id:t.id,field,value});assert.equal((await state()).find(x=>x.id===t.id).stale,null);return{unchanged:true};});
 await test('reversed input orders preserve exact old ordering identification',async()=>{const data=structuredClone(fixture);data.atoms.reverse();data.bonds.reverse();data.texts.reverse();for(const t of data.texts)if(t.gen)t.gen.atoms.reverse();await fresh(false,data);assert.equal((await state()).filter(t=>t.stale==='rules').length,1);return{permuted:true};});
 for(const op of ['export:svg','copy','ole'])await test('cold '+op+' waits for order check then warns',async()=>{const release=await fresh(true);await run(op);await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>outputs.length),0);assert.equal(await page.evaluate(()=>done),false);release();await warning();await choose('取消');return{pendingProtected:true};});
})().catch(e=>{report.fatal=e.stack;console.error(e);}).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));report.summary={pass:report.tests.filter(t=>t.status==='pass').length,fail:report.tests.filter(t=>t.status==='fail').length};if(out)fs.writeFileSync(path.join(out,make?'fixture-provenance.json':'salt-order-results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({summary:report.summary,errors:report.errors,fatal:report.fatal,fixture:report.fixture?.sha256}));process.exitCode=report.fatal||report.summary.fail||report.errors.length?1:0;});
