// Rule-6 targeted migration of known old salt naming errors.
// Headless frontend only. No native clipboard/Office calls or external network.
// PLAYWRIGHT_MODULE=<module directory> node tools/test_salt_name_migration.cjs --out <directory>
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../frontend/dist'),fixtures=path.join(__dirname,'fixtures');
const read=n=>JSON.parse(fs.readFileSync(path.join(fixtures,n+'.chemdoc'),'utf8'));
const native=read('actual125-native-salt-names');
const badName=/^(?:氰化四甲基铵|硝酸四甲基铵|N,N,N-trimethylmethanaminium (?:cyanide|nitrate))$/;
const at=process.argv.indexOf('--out'),out=at<0?null:path.resolve(process.argv[at+1]);
if(out)fs.mkdirSync(out,{recursive:true});
const R={scope:'B: isolated headless Edge frontend, backend/clipboard/Office calls intercepted, external network blocked. Real 1.0.25 Windows-saved fixture and separately recorded unmodified 1.0.26 frontend-generated acid salt fixtures. Not native EXE/Office verification.',tests:[],errors:[]};
let server,browser,ctx,page,origin;
async function fresh(data=native,{cold=false}={}){
 if(ctx)await ctx.close();ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1360,height:900}});
 await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 let release;
 if(cold){let gate=new Promise(r=>release=r);await ctx.route('**/RDKit_minimal.wasm',async r=>{const action=await gate;if(action==='fail')await r.abort();else await r.continue();});}
 await ctx.addInitScript(data=>{window.go={main:{App:{GetStartupFile:async()=>({Name:'legacy-salt.chemdoc',Path:'',Text:JSON.stringify(data)}),EmbedState:async()=>({Active:false}),OleStatus:async()=>({Supported:true,Registered:true,Current:true,ReadError:''}),CopyOle:async payload=>window.outputs.push({kind:'ole',...payload}),OfficeDiagState:async()=>({}),SetDirty:()=>{}}}};},data);
 page=await ctx.newPage();page.on('pageerror',e=>R.errors.push(e.message));
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForFunction(n=>window.__app?.doc?.texts?.size===n,data.texts.length);
 if(!cold)await page.evaluate(async()=>await(await import('./js/rdkit.js')).loadRDKit('lib/'));
 await page.evaluate(async()=>{const {backend}=await import('./js/backend.js');window.outputs=[];window.done=false;window.opError=null;
  backend.saveFile=async o=>{outputs.push({kind:'save',...o});return o.defaultName;};backend.copy=async o=>outputs.push({kind:'copy',...o});backend.copyText=async text=>outputs.push({kind:'text',text});__app.ui.oleCopied=async()=>{};Object.defineProperty(backend,'desktop',{configurable:true,get:()=>true});
 });
 if(cold){await page.waitForTimeout(80);assert.equal(await page.evaluate(async()=>await(await import('./js/rdkit.js')).rdkitReady()),false);}
 return release;
}
// Loading a v1.0.25 document schedules a separate RDKit identity pass.
// Wait for its observable result, not an arbitrary number of frames.
// These two ethanol captions in the real fixture retain their old source
// because the former explicit isotope geometry does not match as drawn.
async function legacyReady(){
  const tag=await page.evaluate(async()=>{
    const rd=await import('./js/rdkit.js');await rd.loadRDKit('lib/');
    return 'id2/'+rd.rdkitVersion();
  });
  await page.waitForFunction(tag=>{
    const labels=[...__app.doc.texts.values()].filter(t=>t.id!==273&&t.id!==289);
    return labels.length===30&&labels.every(t=>t.gen?.src?.rd===tag);
  },tag,{timeout:12000});
  return tag;
}
const names=()=>page.evaluate(async()=>{const {nameStale,nameRuleCheckPending}=await import('./js/identity.js');return [...__app.doc.texts.values()].map(t=>({id:t.id,text:t.text,gen:t.gen,stale:nameStale(__app.doc,t),pending:nameRuleCheckPending(t,__app.doc)}));});
const targets=async()=>(await names()).filter(t=>badName.test(t.text));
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
async function start(op){await page.evaluate(op=>{window.done=false;window.opError=null;const a=__app;const result=op.startsWith('export:')?a.exportAs(op.slice(7),{selection:false}):op==='copy'?a.copy(false):op==='cut'?a.copy(true):op==='svg'?a.copyAs('svg'):a.copyOle();Promise.resolve(result).then(()=>window.done=true,e=>{opError=e.message;window.done=true;});},op);}
async function warning(){await page.locator('.dialog').waitFor();const text=await page.locator('.dialog').textContent();assert(text.includes('名称已过期'));assert(text.includes('按旧版规则生成'));return text;}
async function choose(text){await page.locator('.dialog').getByRole('button',{name:text,exact:true}).click();await page.waitForFunction(()=>done);assert.equal(await page.evaluate(()=>opError),null);}
async function refusedRegeneration(ids){await page.evaluate(ids=>__app.regenerateNames(ids),ids);await page.waitForFunction(()=>{const text=document.getElementById('toasts').textContent;return !__app._naming&&text.includes('中文名称')&&text.includes('英文名称')&&text.includes('未生成');});}
async function test(name,fn){const filter=process.argv.find(a=>a.startsWith('--only='))?.slice(7);if(filter&&!name.includes(filter))return;try{await fresh();const detail=await fn();R.tests.push({name,status:'pass',detail});console.log('PASS '+name);}catch(e){R.tests.push({name,status:'fail',error:e.stack});console.error('FAIL '+name+': '+e.message);if(out)await page?.screenshot({path:path.join(out,'failure-'+R.tests.length+'.png')}).catch(()=>{});}}
(async()=>{
 server=http.createServer((q,r)=>{const rel=decodeURIComponent(new URL(q.url,'http://local').pathname).replace(/^\/+/, '')||'index.html',p=path.resolve(root,rel);if(!p.startsWith(root+path.sep)){r.writeHead(403);r.end();return;}fs.readFile(p,(e,b)=>{r.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.css':'text/css','.html':'text/html','.wasm':'application/wasm'}[path.extname(p)]||'application/octet-stream')});r.end(e?'missing':b);});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.EDGE_EXE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,chromiumSandbox:true});
 await test('real Windows 1.0.25 file: four known bad salt names expire, 28 adjacent names remain valid',async()=>{const all=await names(),bad=all.filter(t=>badName.test(t.text));assert.equal(all.length,32);assert.equal(bad.length,4);assert(bad.every(t=>t.stale==='rules'&&t.gen.ver===5&&t.gen.eng==='OpenDraw 1.0.25'));assert(all.filter(t=>!badName.test(t.text)).every(t=>t.stale===null));if(out)await page.screenshot({path:path.join(out,'legacy-salts-marked.png')});return {bad,correctOldControls:28};});
 await test('failed OO-nitrate regeneration keeps the exact old texts expired',async()=>{const before=(await targets()).filter(t=>/nitrate|硝酸/.test(t.text));await refusedRegeneration(before.map(t=>t.id));const after=(await targets()).filter(t=>/nitrate|硝酸/.test(t.text));assert.deepEqual(after.map(t=>t.text),before.map(t=>t.text));assert(after.every(t=>t.stale==='rules'));const toast=await page.locator('#toasts').textContent();assert(toast.includes('未生成'));return {after,toast};});
 await test('supported C13 cyanide regenerates with its nuclide; OO-nitrate stays expired',async()=>{const before=(await targets()).filter(t=>/cyanide|氰化/.test(t.text));await page.evaluate(ids=>__app.regenerateNames(ids),before.map(t=>t.id));await page.waitForFunction(()=>!__app._naming&&[...__app.doc.texts.values()].some(t=>t.text==='(¹³C)氰化四甲基铵')&&[...__app.doc.texts.values()].some(t=>t.text==='N,N,N-trimethylmethanaminium (¹³C)cyanide'));const after=await names(),correct=after.filter(t=>t.text==='(¹³C)氰化四甲基铵'||t.text==='N,N,N-trimethylmethanaminium (¹³C)cyanide');assert.equal(correct.length,2);assert(correct.every(t=>t.stale===null));assert.equal((await targets()).length,2);assert((await targets()).every(t=>t.stale==='rules'));return{correct,unsupportedStillExpired:await targets()};});
 for(const op of ['export:svg','export:png','export:emf','export:cdxml','copy','cut','svg','ole'])await test(op+' asks for old salt names; cancel emits nothing',async()=>{await legacyReady();const before=await page.evaluate(()=>__app.doc.toJSON());await start(op);const text=await warning();assert.equal(await page.evaluate(()=>outputs.length),0);await choose('取消');assert.equal(await page.evaluate(()=>outputs.length),0);assert.deepEqual(await page.evaluate(()=>__app.doc.toJSON()),before);return {dialog:text};});
 await test('omitting old salts removes only four generated wrong names from SVG',async()=>{await start('export:svg');await warning();await choose('不含旧名称');const text=await page.evaluate(()=>outputs[0].data);const labels=await svgLabels();for(const n of native.texts.filter(t=>badName.test(t.text)))assert(!labels.includes(n.text));assert(labels.includes('sodium acetate'));assert((await targets()).every(t=>t.stale==='rules'));if(out)fs.writeFileSync(path.join(out,'known-salt-names-omitted.svg'),text);return {noSilentBadNames:true};});
 await test('explicit inclusion requires the old-name warning',async()=>{await start('export:svg');await warning();await choose('包含旧名称');const labels=await svgLabels();for(const n of native.texts.filter(t=>badName.test(t.text)))assert(labels.includes(n.text));return {explicitUserChoice:true};});
 await test('failed regeneration, movement undo/redo and saved reload keep rule status',async()=>{const bad=await targets();await refusedRegeneration(bad.map(t=>t.id));await page.evaluate(()=>{const a=__app;a.history.begin();[...a.doc.atoms.values()][0].x+=1;a.doc.touch();a.history.commit();});assert((await targets()).every(t=>t.stale==='rules'));await page.evaluate(()=>__app.history.undo());assert((await targets()).every(t=>t.stale==='rules'));await page.evaluate(()=>__app.history.redo());assert((await targets()).every(t=>t.stale==='rules'));const data=await page.evaluate(()=>__app.doc.toJSON());if(out)fs.writeFileSync(path.join(out,'failed-regeneration-saved.chemdoc'),JSON.stringify(data,null,2));await fresh(data);assert((await targets()).every(t=>t.stale==='rules'));await start('export:svg');await warning();await choose('取消');return {survivesUndoRedoReload:true};});
 await test('user edits a bad generated salt name into ordinary text without migrating it',async()=>{const bad=await targets();await editCaption(bad[0].id,bad[0].text,'用户文字：氰化四甲基铵');const all=await names(),edited=all.find(t=>t.id===bad[0].id);assert.equal(edited.text,'用户文字：氰化四甲基铵');assert.equal(edited.gen,undefined);assert.equal(edited.stale,null);assert.equal(all.filter(t=>t.stale==='rules').length,3);return edited;});
 await test('ordinary handwritten old-salt spelling is preserved',async()=>{await page.evaluate(()=>{for(const t of __app.doc.texts.values())delete t.gen;__app.doc.touch();});assert((await names()).every(t=>t.stale===null));await start('export:svg');await page.waitForFunction(()=>done);assert.equal(await page.locator('.dialog').count(),0);assert.equal(await page.evaluate(()=>outputs.length),1);const labels=await svgLabels();for(const n of native.texts.filter(t=>badName.test(t.text)))assert(labels.includes(n.text));return {ordinaryTextNotInvalidated:true};});
 await test('different text with old metadata is not automatically declared a known wrong name',async()=>{await page.evaluate(()=>{for(const t of __app.doc.texts.values())if(/氰化四甲基铵|硝酸四甲基铵|trimethylmethanaminium (?:cyanide|nitrate)$/.test(t.text))t.text='unrelated reviewer annotation';__app.doc.touch();});assert((await names()).every(t=>t.stale===null));return {exactOldOutputRequired:true};});
 await test('structural modification still has priority over old-rule expiry',async()=>{const bad=await targets();await page.evaluate(id=>{const t=__app.doc.texts.get(id),a=__app.doc.atoms.get(t.gen.atoms[0]);a.iso=15;__app.doc.touch();},bad[0].id);assert.equal((await names()).find(t=>t.id===bad[0].id).stale,'changed');return {structuralStale:'changed'};});
 await test('reversing atom/bond/text orders preserves targeted migration',async()=>{const data=structuredClone(native);data.atoms.reverse();data.bonds.reverse();data.texts.reverse();for(const t of data.texts)t.gen.atoms.reverse();await fresh(data);const all=await names();assert.equal(all.filter(t=>t.stale==='rules').length,4);assert(all.filter(t=>!badName.test(t.text)).every(t=>t.stale===null));return {stableAfterOrderChanges:true};});
 for(const [fixture,expected] of [['actual126-calcium-hydrogen-carbonate','calcium bis(hydrogen carbonate)'],['actual126-calcium-hydrogen-sulfate','calcium bis(hydrogen sulfate)'],['actual126-calcium-dihydrogen-phosphate','calcium bis(dihydrogen phosphate)']])await test(fixture+' targets only wrong English, regenerates with current rules',async()=>{await fresh(read(fixture));const old=await names(),en=old.find(t=>t.gen.lang==='en'),zh=old.find(t=>t.gen.lang==='zh');assert.equal(en.stale,'rules');assert.equal(zh.stale,null);await page.evaluate(id=>__app.regenerateNames([id]),en.id);await page.waitForFunction(expected=>!__app._naming&&[...__app.doc.texts.values()].some(t=>t.gen?.lang==='en'&&t.text===expected),expected);const after=await names(),now=after.find(t=>t.gen.lang==='en');assert.equal(now.text,expected);assert.equal(now.stale,null);assert.equal(now.gen.ver,await page.evaluate(async()=>(await import('./js/naming.js')).NAMING_VERSION));await page.evaluate(()=>__app.history.undo());assert.equal((await names()).find(t=>t.gen.lang==='en').stale,'rules');await page.evaluate(()=>__app.history.redo());const saved=await page.evaluate(()=>__app.doc.toJSON());await fresh(saved);assert.equal((await names()).find(t=>t.gen.lang==='en').stale,null);return {oldEnglish:en.text,corrected:now.text,ChinesePreserved:zh.text};});
 await test('one hydrogen carbonate component remains valid in both languages',async()=>{await fresh(read('actual126-sodium-hydrogen-carbonate'));const all=await names();assert(all.every(t=>t.stale===null));return all;});
 await test('already grouped English with old provenance remains valid',async()=>{const data=read('actual126-calcium-hydrogen-carbonate');data.texts.find(t=>t.gen.lang==='en').text='calcium bis(hydrogen carbonate)';await fresh(data);assert((await names()).every(t=>t.stale===null));return {correctGroupingPreserved:true};});
 await test('cold CDXML cancel leaves exactly the same document as an idle open',async()=>{
   const state=()=>page.evaluate(()=>({doc:__app.doc.toJSON(),history:__app.history.position(),outputs:outputs.length}));
   let idle;
   for(const op of ['idle','export:cdxml']){
     const release=await fresh(native,{cold:true});
     const before=await state();
     if(op!=='idle')await start(op);
     release('ready');
     if(op!=='idle'){await warning();await choose('取消');}
     const tag=await legacyReady(),after=await state();
     // Permit only the precise version tag changes observed on idle load.
     // Keep the old texts, molecule, SMILES, history and all other fields.
     for(const t of before.doc.texts){
       assert.equal(t.gen.src.rd,'id2/2023.09.2');
       if(t.id!==273&&t.id!==289)t.gen.src.rd=tag;
     }
     assert.deepEqual(after,before);
     assert.equal(after.outputs,0);
     if(op==='idle')idle=after;else assert.deepEqual(after,idle);
   }
   return {idleMatchesCancel:true,emitted:0};
 });
 await test('cold pending predicate keeps its one-argument Array.some callback form safe',async()=>{const release=await fresh(native,{cold:true});const result=await page.evaluate(async()=>{const {nameRuleCheckPending}=await import('./js/identity.js');return {callback:[...__app.doc.texts.values()].some(nameRuleCheckPending),scoped:[...__app.doc.texts.values()].some(t=>nameRuleCheckPending(t,__app.doc))};});assert.equal(result.callback,true);assert.equal(result.scoped,true);release();await require('./browser-local.cjs').until(page,async()=>await(await import('./js/rdkit.js')).rdkitReady());return result;});
 await test('cold real old salts draw four rule markers on ready without a gesture',async()=>{const release=await fresh(native,{cold:true});assert((await targets()).every(t=>t.pending&&t.stale===null));release();await page.waitForFunction(()=>document.querySelectorAll('.name-stale').length===4);assert((await targets()).every(t=>t.stale==='rules'));return {coldKnownSaltsMarked:true};});
 for(const op of ['export:svg','copy','ole'])await test('cold '+op+' waits and asks for the known old salt names',async()=>{const release=await fresh(native,{cold:true});await start(op);await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>outputs.length),0);assert.equal(await page.evaluate(()=>done),false);release();await warning();await choose('取消');assert.equal(await page.evaluate(()=>outputs.length),0);return {waitedThenAsked:true};});
 await test('cold salt checking failure emits nothing',async()=>{const release=await fresh(native,{cold:true});await start('export:svg');release('fail');await page.waitForFunction(()=>done);assert.equal(await page.evaluate(()=>outputs.length),0);assert((await targets()).every(t=>t.stale===null));return {unverifiedOutputBlocked:true};});
 await test('cold correct single acid salt waits, then exports without false expiry',async()=>{const release=await fresh(read('actual126-sodium-hydrogen-carbonate'),{cold:true});await start('export:svg');await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>outputs.length),0);release();await page.waitForFunction(()=>done);assert.equal(await page.locator('.dialog').count(),0);assert.equal(await page.evaluate(()=>outputs.length),1);assert((await names()).every(t=>t.stale===null));return {validOldNamesPreserved:true};});
 await test('newer dialog while cold salt check is pending is not replaced',async()=>{const release=await fresh(native,{cold:true});await start('export:svg');await page.evaluate(()=>{window.saveResult='pending';__app.ui.askSave('newer-save.chemdoc').then(x=>saveResult=x);window.saveModal=__app.ui.modal;});release();await page.waitForFunction(()=>done);assert.equal(await page.evaluate(()=>__app.ui.modal===saveModal),true);assert.equal(await page.evaluate(()=>saveResult),'pending');assert.equal(await page.evaluate(()=>outputs.length),0);await page.locator('.dialog').getByRole('button',{name:'取消',exact:true}).click();return {newerDialogPreserved:true};});
})().catch(e=>{R.fatal=e.stack;console.error(e);}).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));R.counts={pass:R.tests.filter(t=>t.status==='pass').length,fail:R.tests.filter(t=>t.status==='fail').length};if(out)fs.writeFileSync(path.join(out,'salt-migration-results.json'),JSON.stringify(R,null,2));console.log(JSON.stringify({counts:R.counts,errors:R.errors,fatal:R.fatal}));process.exitCode=R.fatal||R.counts.fail||R.errors.length?1:0;});
