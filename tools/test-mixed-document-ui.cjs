const assert=require('node:assert/strict'),fs=require('node:fs');
// Exercise both the current database and the original localStorage fallback
// with exactly the same protected document and damaged index.
const run=legacyStore=>require('./browser-local.cjs')(async({p,frame})=>{
  const invoke=label=>p.evaluate(label=>{a.ui.menuActions().find(i=>i.label===label).run();},label);
  const download=async action=>{
    const next=p.waitForEvent('download');
    await action();
    const f=await next;
    const data=JSON.parse(fs.readFileSync(await f.path(),'utf8'));
    assert.match(f.suggestedFilename(),/\.chemdoc$/i);
    await f.delete();await frame();
    return data;
  };
  const read=name=>JSON.parse(fs.readFileSync('examples/'+name+'.chemdoc','utf8'));
  const source=await p.evaluate(async([route,example])=>{
    const {newRecord}=await import('./js/compound-records.js');
    const {nativeText}=await import('./js/native-file.js');
    const d=D.fromJSON(route),r=example.drawing.notebook[0],ids=d.yieldLinks[0].ids;
    d.notebook=[{...newRecord(d,ids,'X1'),batches:r.batches,optical:r.optical,spectra:r.spectra}];
    d.notebook[0].batches[0].notes='PRIVATE-BATCH';
    d.regions=[{name:'PRIVATE-REGION',atoms:ids,texts:[],arrows:[],graphics:[],format:'pdf',width:4,dpi:600,white:true}];
    d.touch();return JSON.parse(nativeText(d));
  },[read('linked-yield'),read('synthetic-record')]);
  const load=(data,name)=>p.evaluate(([v,Name])=>a.loadFileData({Name,Text:JSON.stringify(v)}),[data,name]);
  assert(await load(source,'route.chemdoc'));await frame();
  await invoke('本机历史记录…');
  const box=p.locator('.history-pane');
  await box.locator('input[type=text]').fill('mixed');
  await box.locator('.scheme-edit button').click();
  await p.waitForFunction(()=>!a.ui.modal.dlg._primary.disabled);
  await p.keyboard.press('Escape');await frame();
  await p.evaluate(()=>a.history.run(()=>{a.doc.addAtom(550,0,{el:'N'});a.doc.touch();}));
  await p.evaluate(()=>{a.flushRecovery();return a.recQueue;});
  const backup=await p.evaluate(async()=>{
    const {recoveryStore}=await import('./js/recovery.js');
    const entries=await recoveryStore.list();
    const text=await recoveryStore.get(entries[0].id);
    const index=localStorage.getItem('ss.rec.index');
    const key='older-version';
    localStorage.setItem('ss.rec.doc.'+key,text);
    localStorage.setItem('ss.rec.index','[invalid');
    const rows=await recoveryStore.list();
    const missing=rows.find(m=>m.id===key);
    const active=rows.find(m=>m.id===entries[0].id);
    if(index==null)localStorage.removeItem('ss.rec.index');
    else localStorage.setItem('ss.rec.index',index);
    localStorage.removeItem('ss.rec.doc.'+key);
    return {copy:JSON.parse(text),entry:missing,active:!!active&&!active.unindexed};
  });
  assert.equal(backup.active,true);
  assert.deepEqual(backup.copy.requires,source.requires);
  assert(backup.entry.unindexed);
  assert.equal(backup.entry.atoms,15);
  const changed=await download(()=>p.keyboard.press('Control+s'));
  assert.deepEqual(backup.copy,changed);
  assert.deepEqual(changed.requires,source.requires);
  assert.equal(changed.drawing.atoms.length,source.drawing.atoms.length+1);
  assert.deepEqual(changed.drawing.notebook,source.drawing.notebook);
  await invoke('本机历史记录…');
  await p.locator('.dialog .primary').click();await frame();
  const snapshot=()=>p.evaluate(async()=>{
    const {nativeText}=await import('./js/native-file.js');
    return JSON.parse(nativeText(a.doc));
  });
  assert.deepEqual(await snapshot(),source);
  assert.deepEqual(await p.evaluate(()=>[a.dirty,a.filePath]),[true,'']);
  await invoke('保存兼容副本…');
  const legacy=await download(()=>p.locator('.dialog .primary').click());
  assert.equal(legacy.format,'StructureStudio');
  assert.doesNotMatch(JSON.stringify(legacy),/PRIVATE-|"(?:regions|notebook|measurements|yieldLinks|rxn|parts)":/);
  assert.deepEqual(legacy.texts.map(t=>t.text),source.drawing.texts.map(t=>t.text));
  assert.deepEqual(await snapshot(),source);
  assert.deepEqual(await p.evaluate(()=>[a.dirty,a.filePath]),[true,'']);
  const saved=await download(()=>p.keyboard.press('Control+s'));
  assert.deepEqual(saved,source);
  assert(await load(saved,'roundtrip.chemdoc'));await frame();
  assert.deepEqual(await snapshot(),source);
  assert(await load(legacy,'compatible.chemdoc'));await frame();
  assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,a.doc.notebook.length,a.doc.regions.length,a.doc.measurements.size]),[14,0,0,0]);
  console.log('Mixed document passed real downloads, history restoration, compatible export, original isolation and reopen.');
},{width:960,height:620,secure:true,init:legacyStore
  ? page=>page.addInitScript(()=>{
      // Simulate recovery storage being denied without disabling the
      // unrelated document history database exercised by this workflow.
      const open=IDBFactory.prototype.open;
      IDBFactory.prototype.open=function(name,...args) {
        if(name==='OpenDraw.Recovery')throw new DOMException('Test policy','SecurityError');
        return open.call(this,name,...args);
      };
    }) : undefined});
run(false).then(()=>run(true)).catch(e=>{console.error(e);process.exitCode=1});
