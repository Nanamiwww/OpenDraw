// Back-pressure, tab switches and a failed final write. Only synthetic data
// in a temporary browser profile. The real IndexedDB adapter stores receipts.
const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,waitForStartupRecovery})=>{
  await waitForStartupRecovery();
  const initial=await p.evaluate(async()=>{
    const store=(await import('./js/recovery.js')).recoveryStore;
    window.rs=store;
    window.captures=0;window.writes=[];
    const doc=a.doc,toJSON=doc.toJSON.bind(doc),put=a.putCopy.bind(a);
    window.put=put;
    const rec=doc.addRecord('Recovery fixture',Array.from({length:5},(_,i)=>['Field'+i,'v'.repeat(88000)]));
    doc.addAtom(0,0,{el:'C',rec:rec.id});
    doc.addText(20,20,'revision 1');
    a.fileName='Diagram 1';a.setDirty(true);
    doc.toJSON=()=>{captures++;return toJSON();};
    const hold=new Promise(r=>{window.release=r;});
    let started;const entered=new Promise(r=>{started=r;});
    a.putCopy=async(m,json,previous)=>{
      writes.push([m.name,JSON.parse(json).texts.at(-1).text,json.length]);
      if(writes.length===1){started();await hold;}
      return put(m,json,previous);
    };
    a.flushRecovery();await Promise.race([entered,a.recQueue.then(()=>{throw Error('No first recovery write');})]);
    for(let i=0;i<60;i++)a.flushRecovery();
    const repeat=captures;
    // A storage write in progress and one waiting snapshot. No intermediate
    // revision may overtake the latest commit when the gate is released.
    for(let i=2;i<=12;i++){
      doc.addText(20,20,'revision '+i);a.editSeq++;
      a.flushRecovery();
    }
    release();await a.recQueue;
    for(let i=0;i<30;i++)a.flushRecovery();
    await a.recQueue;
    const beforeRename=captures;
    a.fileName='Renamed';a.flushRecovery();await a.recQueue;
    const m=a.recCur;
    return {repeat,beforeRename,captures,writes,stored:JSON.parse(await store.get(m.id)).texts.at(-1).text,
      revision:m.revision,stable:m.name==='Renamed'&&a.tabs.active.recoverySeq===a.editSeq};
  });
  assert.equal(initial.repeat,1);
  assert.equal(initial.beforeRename,12);
  assert.equal(initial.captures,13);
  assert.deepEqual(initial.writes.map(r=>r.slice(0,2)),[['Diagram 1','revision 1'],['Diagram 1','revision 12'],['Renamed','revision 12']]);
  assert(initial.writes.every(r=>r[2]>400000));
  assert.equal(initial.stored,'revision 12');assert.equal(initial.revision,3);assert(initial.stable);
  const state=await p.evaluate(async()=>{
    // A removal is a barrier even if the document and edit sequence match.
    const active=a.tabs.active;
    a.dropSessionRecovery(active);a.flushRecovery();await a.recQueue;
    const after=(await rs.list()).filter(m=>m.session===active.recSession);
    if(after.length!==1||!active.recCur)throw Error('Missing post-save recovery');
    window.saved=await rs.get(active.recCur.id);window.oldID=active.recCur.id;
    const original=a.doc.toJSON,err=[];
    const show=a.ui.toast.bind(a.ui);
    a.ui.toast=(message,...args)=>{err.push(message);return show(message,...args);};
    a.doc.toJSON=()=>{throw Error('PRIVATE_DRAWING_DATA');};
    a.editSeq++;a.flushRecovery();a.flushRecovery();await a.recQueue;
    a.doc.toJSON=original;
    const unchanged=await rs.get(oldID)===saved;
    return {writes:writes.length,unchanged,err,failed:a.recFailed,retry:active.recoverySeq!==a.editSeq};
  });
  assert.equal(state.writes,4);assert(state.unchanged&&state.failed&&state.retry);
  assert.equal(state.err.filter(s=>s.includes('自动备份失败')).length,1);
  assert(!state.err.join('').includes('PRIVATE_DRAWING_DATA'));
  await p.evaluate(async()=>{
    a.doc.addText(32,30,'only in memory');a.editSeq++;
    a.putCopy=async()=>{throw Error('quota');};
    a.flushRecovery();await a.recQueue;
    window.startClose=()=>{window.closing=a.tabs.close();};
    startClose();
  });
  const button=name=>p.getByRole('button',{name,exact:true});
  const failure=async()=>{
    await button('不保存').click();
    await p.getByText('未能完成备份',{exact:true}).waitFor();
    assert((await p.locator('.dialog').innerText()).includes('Renamed'));
    assert.equal(await p.locator('.dialog .primary').innerText(),'继续编辑');
  };
  await failure();
  await p.keyboard.press('Escape');
  assert.deepEqual(await p.evaluate(async()=>[await closing,a.dirty,!!a.ui.editLocked,await rs.get(oldID)===saved,
    (await rs.list()).find(x=>x.id===oldID)?.state,!!a.tabs.active.recoveryClosed]),[false,true,false,true,'open',false]);
  await p.evaluate(()=>startClose());
  await failure();await button('继续编辑').click();
  assert.equal(await p.evaluate(()=>closing),false);
  const good=await p.evaluate(async()=>{
    a.putCopy=put;a.flushRecovery();await a.recQueue;
    return [a.recFailed,JSON.parse(await rs.get(a.recCur.id)).texts.at(-1).text,a.tabs.active.recoverySeq===a.editSeq];
  });
  assert.deepEqual(good,[false,'only in memory',true]);
  // A deliberate discard is still possible on a full disk. The previously
  // stored data must survive, with no bogus receipt for the last edit.
  await p.evaluate(async()=>{
    a.putCopy=async()=>{throw Error('quota');};
    a.history.run(()=>a.doc.addText(32,80,'new, no backup'));
    startClose();
  });
  await failure();await button('仍然关闭').click();
  assert.deepEqual(await p.evaluate(async()=>[await closing,a.doc.isEmpty(),JSON.parse(await rs.get(oldID)).texts.at(-1).text]),[true,true,'only in memory']);
  console.log('Recovery queue verified. 60 duplicate flushes captured once. Pending commits coalesced. Storage failure, cancellation, retry and deliberate discard passed.');
});
