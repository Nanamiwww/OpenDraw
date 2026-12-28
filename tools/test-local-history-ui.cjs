const assert=require('node:assert/strict'),fs=require('node:fs');
require('./browser-local.cjs')(async({p,frame})=>{
 const open=async()=>{await p.evaluate(()=>a.ui.menuActions().find(it=>it.label==='本机历史记录…').run());await frame()};
 const sample=fs.readFileSync('examples/reaction-worksheet.chemdoc','utf8');
 assert(await p.evaluate(Text=>a.loadFileData({Name:'sample.chemdoc',Text}),sample));await frame();
 await open();
 assert(!await p.locator('.history-pane input[type=checkbox]').first().isChecked());
 await p.locator('.history-pane input[type=text]').fill('reference');
 await p.locator('.history-pane .scheme-edit button').click();
 const rows=p.locator('.snapshot-list option');
 await rows.first().waitFor({state:'attached',timeout:2500}).catch(async e=>{
  console.error(await p.locator('.history-pane').innerText(),await p.evaluate(async()=>{
    const mod=await import('./js/document-history.js');
    try{return [await mod.listSnapshots(),a.recSession,!!crypto.subtle,a.ui.modal?.dlg._primary.disabled];}catch(e){return e.stack;}
  }));throw e;
 });
 await p.waitForFunction(()=>!a.ui.modal.dlg._primary.disabled);
 assert.match(await rows.first().innerText(),/reference/);
 await p.locator('.history-pane input[type=checkbox]').first().check();
 await p.keyboard.press('Escape');await frame();
 await p.evaluate(()=>a.history.run(()=>a.doc.addAtom(550,0,{el:'N'})));await frame();
 const wd=p.waitForEvent('download');await p.keyboard.press('Control+s');await wd;await frame();
 await p.evaluate(()=>a.snapshotQueue);
 const info=await p.evaluate(async()=>{
  const {listSnapshots,snapshotDoc}=await import('./js/document-history.js');
  const rows=await listSnapshots();
  return Promise.all(rows.map(async r=>[r.auto,(await snapshotDoc(r.id)).atoms.size,r.name]));
 });
 assert.deepEqual(info,[[true,15,'sample.chemdoc'],[false,14,'sample']]);
 await open();assert.equal(await rows.count(),2);
 await p.locator('.snapshot-list').selectOption({index:1});await p.locator('.dialog .primary').click();await frame();
 assert.deepEqual(await p.evaluate(()=>[a.tabs.items.length,a.doc.atoms.size,a.doc.measurements.size,a.dirty,a.filePath]),[2,14,4,true,'']);
 await p.evaluate(()=>{a.history.run(()=>a.doc.addAtom(555,50));a.flushRecovery();return a.recQueue});
 assert(await p.evaluate(()=>!!a.recCur));
 const extra=await p.evaluate(async()=>{
   const {listSnapshots,addSnapshot,removeSnapshot,historyGroup}=await import('./js/document-history.js');
   const revision=i=>{const d=new D();d.addAtom(i,0);return JSON.stringify(d);};
   for(let i=0;i<12;i++)await addSnapshot({path:'sample-file',name:'same',json:revision(i),auto:true});
   await addSnapshot({path:'sample-file',name:'same',json:revision(11),auto:true});
   const bad=JSON.parse(revision(12));
   bad.atoms[0].rec=1;
   bad.records=[{id:1,name:'bad',props:Array(501).fill(['f','data'])}];
   const rejected=await addSnapshot({path:'sample-file',name:'same',json:JSON.stringify(bad),auto:true}).then(()=>false,e=>e.limit==='entities');
   if(!rejected)throw Error('Invalid automatic snapshot displaced a valid revision');
   const k=await historyGroup('sample-file'),all=await listSnapshots();
   const subset=all.filter(r=>r.group===k);await removeSnapshot(subset[0].id);
   return [subset.length,(await listSnapshots()).length,all.filter(r=>!r.auto).length];
 });
 assert.deepEqual(extra,[10,11,1]);
 await p.evaluate(t=>{const o=JSON.parse(t);a.importFileData({Name:'draft.chemdoc',Text:JSON.stringify(o)})},sample);
 assert.match(await p.locator('.dialog').innerText(),/省略计量表/);await p.keyboard.press('Escape');
 assert.equal(await p.evaluate(()=>a.doc.atoms.size),15);
 console.log('Named and automatic snapshots, deduplication, private copies, retention, recovery and merge warning passed.');
},{width:930,height:610,secure:true}).catch(e=>{console.error(e);process.exitCode=1});
