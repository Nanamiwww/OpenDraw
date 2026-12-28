// Two real editing windows sharing a recovery store. All drawings are synthetic.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const probe = require('./browser-local.cjs');
const {until}=probe;
const ready=async page=>{
  await page.waitForFunction(()=>!!window.__app?.startupRecovery);
  await page.evaluate(()=>__app.startupRecovery);
};
const original = () => probe(async({p,context})=>{
  const peer=await context.newPage(),errors=[];
  peer.setDefaultTimeout(6000);
  peer.on('pageerror',e=>errors.push(e.message));
  await peer.goto(p.url());
  await ready(peer);
  await ready(p);
  for(const page of [p,peer])await page.evaluate(async()=>{
    window.a=window.__app;
    window.rs=(await import('./js/recovery.js')).recoveryStore;
    await a.recQueue;
  });
  const write=label=>p.evaluate(async label=>{
    a.history.run(()=>a.doc.addText(20,25*a.doc.texts.size,label));
    a.setDirty(true);
    a.autosave.cancel?.();
    await a.writeAutosave();
    await a.recQueue;
    return a.tabs.active.recCur.id;
  },label);
  const id=await write('original');
  const show=async(page=peer)=>{
    await page.locator('#menubar button').getByText('文件',{exact:true}).click();
    await page.locator('#popups .mi-label').getByText('历史与恢复',{exact:true}).hover();
    await page.locator('#popups .mi').filter({hasText:'恢复未保存的绘图'}).click();
    await page.locator('.rv-row').first().waitFor();
  };
  const close=async(page=peer)=>page.locator('.dfoot button').getByText('关闭',{exact:true}).click();
  const erase=peer.locator('.rv-row [title="删除备份"]');
  const restore=page=>page.locator('.rv-row button').filter({hasText:'恢复'}).first().click();
  const copy=()=>peer.evaluate(async id=>{
    const m=(await rs.list()).find(m=>m.id===id);
    if(!m)return null;
    return {state:m.state,prompted:!!m.prompted,live:!!a.recoveryLive(m,true),
      texts:JSON.parse(await rs.get(id)).texts.map(t=>t.text)};
  },id);
  const assertOwner=async texts=>assert.deepEqual(await copy(),{state:'open',prompted:false,live:true,texts});
  const expectClone=async page=>{
    await page.waitForFunction(id=>a.tabs.active.recCur&&a.tabs.active.recCur.id!==id&&a.dirty&&a.doc.texts.size,id);
    await page.evaluate(()=>a.recQueue);
    assert.notEqual(await page.evaluate(()=>a.tabs.active.recCur.id),id);
  };
  await show();
  assert.equal(await erase.count(),0);
  // Same ID, new title and body in a different renderer. The stale
  // restore must refresh the list without cloning or renaming anything.
  const tabsBefore=await peer.evaluate(()=>a.tabs.items.length);
  await p.evaluate(async()=>{
    const c=a.tabs.active;
    a.fileName='Updated copy';
    a.doc.texts.values().next().value.text='newer';
    a.editSeq++;
    await a.writeAutosave(c);await a.recQueue;
  });
  await restore(peer);
  await peer.locator('.rv-name').filter({hasText:'Updated copy'}).waitFor();
  assert.deepEqual(await peer.evaluate(()=>[a.tabs.items.length,a.doc.texts.size]),[tabsBefore,0]);
  await assertOwner(['newer']);
  await close();
  await p.evaluate(async()=>{
    a.doc.texts.values().next().value.text='original';
    a.editSeq++;await a.writeAutosave();await a.recQueue;
  });
  await show();
  await restore(peer);
  await expectClone(peer);
  await assertOwner(['original']);
  await show();
  assert.equal(await erase.count(),0);
  assert.equal(await write('second'),id);
  await close();
  await assertOwner(['original','second']);
  // Model an expired heartbeat before displaying a list. The owner resumes
  // while that exact dialog is still on screen and refreshes the same ID.
  // Move the test clocks instead of rewriting the stored receipt. An
  // external rewrite is a different case and must now rotate the id.
  const expire=async()=>{
    for(const page of [p,peer])await page.evaluate(()=>{
      const now=Date.now;
      Date.now=()=>now()+160000;
    });
    return peer.evaluate(async id=>{
      const old=(await rs.list()).find(m=>m.id===id);
      return old&&!a.recoveryLive(old,true);
    },id);
  };
  assert.equal(await expire(),true);
  await show();
  assert.equal(await erase.count(),1);
  assert.equal(await write('third'),id);
  await erase.click();
  await peer.waitForFunction(()=>document.querySelector('.rv-list')?.innerText.includes('其他窗口可能正在编辑'));
  assert.equal(await erase.count(),0);
  await close();
  await assertOwner(['original','second','third']);
  assert.equal(await expire(),true);
  await show();
  await peer.locator('.dfoot .btn').first().click();
  assert.match(await peer.locator('.dfoot .btn').first().innerText(),/确认.*1/);
  assert.equal(await write('fourth'),id);
  await peer.locator('.dfoot .btn').first().click();
  await peer.waitForFunction(()=>document.querySelector('.rv-list')?.innerText.includes('其他窗口可能正在编辑'));
  await close();
  await assertOwner(['original','second','third','fourth']);
  // A stale reminder or expired retention candidate cannot apply either.
  assert.equal(await expire(),true);
  await peer.evaluate(async id=>{window.old=(await rs.list()).find(m=>m.id===id)},id);
  assert.equal(await write('fifth'),id);
  assert.deepEqual(await peer.evaluate(async()=>{
    await a.announceRecovery([old]);
    return [await rs.change(old,{state:'restored'}),await rs.change(old),await a.deleteRecovery(old)];
  }),[false,false,false]);
  await assertOwner(['original','second','third','fourth','fifth']);
  // A clone from the original window cannot deprotect that tab either.
  await show(p);
  await restore(p);
  await expectClone(p);
  await assertOwner(['original','second','third','fourth','fifth']);
  // A closed snapshot still supports ordinary restore, then deletion.
  await peer.evaluate(async()=>{
    const now=Date.now()+100;
    await rs.put({id:'closed',session:'closed',name:'saved elsewhere',t0:now,t:now,state:'discarded'},JSON.stringify(a.doc.toJSON()));
  });
  await show();
  await peer.locator('.rv-row').filter({hasText:'saved elsewhere'}).locator('button').first().click();
  await peer.waitForFunction(()=>a.tabs.active.fileName==='saved elsewhere' && !!a.tabs.active.recCur);
  await peer.evaluate(()=>a.recQueue);
  assert.equal(await peer.evaluate(async()=>(await rs.list()).find(m=>m.id==='closed').state),'restored');
  await show();
  await peer.locator('.rv-row').filter({hasText:'已恢复'}).locator('[title="删除备份"]').click();
  await until(peer,async()=>!(await rs.list()).find(m=>m.id==='closed'));
  await assertOwner(['original','second','third','fourth','fifth']);
  assert.deepEqual(errors,[]);
  console.log('Two windows: peer and same-window clones, stale single/bulk delete, reminder and retention, closed restore/delete passed.');
},{secure:true});

// A second renderer can still see old localStorage data when a Web Lock
// changes hands. Serialize the two actions explicitly, then inspect both
// pages after the write and the stale deletion have *both* completed.
const competing = fallback => probe(async({p,context})=>{
  const peer=await context.newPage();
  await peer.goto(p.url());
  await ready(peer);
  await ready(p);
  for(const page of [p,peer])await page.evaluate(async()=>{
    window.a=__app;
    window.rs=(await import('./js/recovery.js')).recoveryStore;
    await a.recQueue;
    window.append=async tag=>{
      a.history.run(()=>a.doc.addText(20,12*a.doc.texts.size,tag));
      a.setDirty(true);a.autosave.cancel?.();
      await a.writeAutosave();await a.recQueue;
      if(a.tabs.active.recoverySeq!==a.tabs.active.editSeq)throw Error('edit not committed');
      return a.tabs.active.recCur.id;
    };
    window.changes=[];
    window.storageWrites=[];
    const setItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      setItem.call(this,key,value);
      if(this===localStorage && key.startsWith('ss.rec.'))storageWrites.push(key);
    };
    const change=rs.change.bind(rs);
    rs.change=async (m,fields)=>{
      const result=await change(m,fields);
      changes.push([m.id,fields?.prompted?'notice':'delete',result]);
      return result;
    };
    window.queued=async n=>(await navigator.locks.query()).pending.filter(l=>l.name==='ss.rec.write').length>=n;
  });
  // Deleting a recoverable drawing while a second renderer is about to
  // mark a reminder must not revive either its index or the drawing itself.
  await peer.waitForFunction(()=>window.a && window.rs);
  for(let step=0;step<12;step++){
    const id='expired-'+step;
    await p.evaluate(async id=>{
      const t=Date.now()-180000, doc=new D();
      doc.addText(12,18,id);
      const body=JSON.stringify(doc.toJSON());
      await rs.put({id,session:id,inst:'other',t,t0:t,beat:t,state:'open',name:id,
        atoms:0,arrows:0,texts:1,size:body.length,revision:1},body);
      void a.ui.showRecovery();
    },id);
    const remove=p.locator('.rv-row').filter({hasText:id}).locator('[title="删除备份"]');
    await remove.waitFor();
    await until(peer,async id=>(await rs.list()).some(m=>m.id===id),id);
    const commits=(page)=>page.evaluate(id=>changes.filter(c=>c[0]===id).map(c=>c.slice(1)),id);
    if(step<6){
      // Both requests have reached the real Web Lock, in this order.
      await p.evaluate(()=>new Promise(held=>{
        window.gate=navigator.locks.request('ss.rec.write',()=>new Promise(done=>{window.release=done;held()}));
      }));
      try {
        await remove.click();
        await until(p,()=>queued(1));
        await peer.evaluate(()=>{window.remind=a.offerRecovery()});
        await until(peer,()=>queued(2));
      } finally {
        await p.evaluate(async()=>{release();await gate;await a.recQueue});
      }
      await peer.evaluate(()=>window.remind);
      assert.deepEqual(await commits(p),[['delete',true]]);
      const notice=await commits(peer);
      if(fallback){
        // A stale localStorage replica may still record a notice token.
        // That can never write the body, the index or other metadata.
        const keys=await peer.evaluate(()=>storageWrites.splice(0));
        assert.deepEqual(notice,[['notice',keys.length===1]]);
        assert.deepEqual(keys,notice[0][1]?['ss.rec.notice.'+id]:[]);
      }else assert.deepEqual(notice,[['notice',false]]);
    }else{
      // The other window has committed first. Preserve that revision and
      // require another click on the refreshed list before deleting it.
      await peer.evaluate(()=>a.offerRecovery());
      assert.deepEqual(await commits(peer),[['notice',true]]);
      await until(p,async id=>(await rs.list()).find(m=>m.id===id)?.prompted,id);
      await remove.click();
      await p.getByText('列表已刷新，1 份备份未删除',{exact:true}).waitFor();
      assert.deepEqual(await commits(p),[['delete',false]]);
      for(const page of [p,peer])assert.equal(await page.evaluate(async id=>
        JSON.parse(await rs.get(id)).texts[0].text,id),id);
      await remove.click();
      await p.evaluate(()=>a.recQueue);
      assert.deepEqual(await commits(p),[['delete',false],['delete',true]]);
    }
    await p.locator('.dfoot button').getByText('关闭',{exact:true}).click();
    for(const page of [p,peer]){
      await until(page,async id=>!(await rs.list()).some(m=>m.id===id),id);
      await until(page,id=>['notice','status','copy','doc'].every(k=>
        localStorage.getItem('ss.rec.'+k+'.'+id)===null),id);
      assert.equal(await page.evaluate(async id=>!!(await rs.get(id).catch(()=>null)) ||
        !!localStorage.getItem('ss.rec.copy.'+id),id),false);
    }
  }
  // Six additional rounds queue an actual startup reminder behind a
  // writer. A renderer acknowledging stale data must not republish it.
  for(let step=0;step<14;step++){
    const id=await p.evaluate(step=>append('start-'+step),step);
    // The peer alone sees an expired copy. Do not forge a second receipt.
    await peer.evaluate(()=>{window.realNow=Date.now;Date.now=()=>realNow()+35*864e5;});
    await until(peer,async id=>{
      const m=(await rs.list()).find(v=>v.id===id);
      if(!m||Date.now()-m.t<30*864e5)return false;
      window.row=m;return true;
    },id);
    const tag='latest-'+step+'-end';
    await p.evaluate(async tag=>{
      await new Promise(held=>{
        window.gate=navigator.locks.request('ss.rec.write',()=>new Promise(done=>{window.release=done;held()}));
      });
      window.saving=append(tag);
    },tag);
    await until(p,()=>queued(1));
    await peer.evaluate(step=>{window.action=step>=8?a.offerRecovery():step%2?a.pruneRecovery():a.deleteRecovery(row)},step);
    await until(peer,()=>queued(2));
    await peer.evaluate(()=>{Date.now=realNow;});
    const next=await p.evaluate(async()=>{release();await gate;return saving});
    await peer.evaluate(()=>window.action);
    assert.equal(next===id,!fallback);
    if (fallback && step>=8) for(const page of [peer,p]){
      await until(page,async id=>!(await rs.list()).some(m=>m.id===id),id);
      assert.equal(await page.evaluate(id=>localStorage.getItem('ss.rec.copy.'+id),id),null);
    }
    for(const page of [p,peer])await until(page,async ([next,tag])=>{
      const m=(await rs.list()).find(v=>v.id===next);
      return m && !m.unindexed && m.state==='open' && a.recoveryInUse(m) &&
        (await rs.get(next).catch(()=>'' )).includes(tag);
    },[next,tag]);
  }
  // The owner resumes after an idle period. A heartbeat must defend the
  // same drawing even without a new edit, including on a stale second page.
  for (let i=0; i<4; i++) {
    const id=await p.evaluate(async i=>{
      const now=Date.now;
      Date.now=()=>now()-180000;
      try {
        const id=await append('before-pause-'+i);
        // Block writes before resuming the clock. Otherwise a real 20 s
        // timer can renew this copy as the peer renders its stale dialog
        // and the next manual heartbeat will correctly be a no-op.
        await new Promise(held=>{
          window.gate=navigator.locks.request('ss.rec.write',()=>new Promise(done=>{window.release=done;held()}));
        });
        return id;
      } finally { Date.now=now; }
    },i);
    await until(peer,async id=>{
      const row=(await rs.list()).find(m=>m.id===id);
      return row && !a.recoveryInUse(row);
    },id);
    await peer.evaluate(()=>a.ui.showRecovery());
    const button=peer.locator('.rv-row [title="删除备份"]');
    await button.waitFor();assert.equal(await button.count(),1);
    await p.evaluate(()=>{a.recoveryBeat();a.flushRecovery();});
    await until(p,()=>queued(1));
    await button.click();
    await until(peer,()=>queued(2));
    const next=await p.evaluate(async()=>{
      release();await gate;await a.recQueue;
      const tab=a.tabs.active;
      if(!tab.dirty||tab.recoverySeq!==tab.editSeq)throw Error('lost active tab after heartbeat');
      return tab.recCur.id;
    });
    assert.equal(next===id,!fallback);
    await peer.evaluate(()=>a.recQueue);
    await peer.locator('.dfoot button').getByText('关闭',{exact:true}).click();
    for(const page of [p,peer])await until(page,async ([next,i])=>{
      const rows=await rs.list(),m=rows.find(v=>v.id===next);
      return rows.length===1 && m && m.state==='open' && a.recoveryInUse(m) &&
        (await rs.get(next)).includes('before-pause-'+i);
    },[next,i]);
  }
  await peer.reload();await ready(peer);
  await until(peer,async()=>{
    const {recoveryStore:store}=await import('./js/recovery.js');
    const rows=await store.list();
    for(const m of rows)if((await store.get(m.id)).includes('latest-7-end'))
      return !m.unindexed && m.state==='open' && __app.recoveryLive(m,true);
    return false;
  });
  // Do not mistake an unindexed, deletable drawing for a successful rescue.
  await peer.evaluate(()=>__app.ui.showRecovery());
  await peer.locator('.rv-row').first().waitFor();
  assert.equal(await peer.locator('.rv-row [title="删除备份"]').count(),0);
  await peer.locator('.dfoot button').getByText('关闭',{exact:true}).click();
  // A busy owner may run its own startup or retention pass while the peer
  // is reading the list. Exercise the real open tab, not a synthetic marker.
  const retained=await p.evaluate(async()=>{
    const now=Date.now(), doc=JSON.stringify(a.doc.toJSON());
    for(let i=0;i<24;i++)await rs.put({id:'closed'+i,t:now+i+1,t0:now,session:'old'+i,state:'discarded',revision:1},doc);
    await a.pruneRecovery();
    const rows=await rs.list();
    return [rows.length,rows.filter(m=>!a.recoveryInUse(m)).map(m=>m.id).sort()];
  });
  const expected=Array.from({length:20},(_,i)=>'closed'+(i+4)).sort();
  assert.deepEqual(retained,[21,expected]);
  // Another renderer can see a partial localStorage batch after put()
  // resolves in the owner. Require the exact retained set in both windows
  // before opening a dialog whose confirmation deliberately freezes it.
  await until(peer,async expected=>{
    const {recoveryStore}=await import('./js/recovery.js');
    const rows=await recoveryStore.list();
    const ids=rows.filter(m=>!__app.recoveryInUse(m)).map(m=>m.id).sort();
    return rows.length===21&&JSON.stringify(ids)===JSON.stringify(expected);
  },expected);
  await peer.evaluate(()=>__app.ui.showRecovery());
  await peer.locator('.rv-row').first().waitFor();
  const erase=peer.locator('.dfoot .btn').first();
  await erase.click();
  assert.match(await erase.innerText(),/确认.*20/);
  await erase.click();
  await peer.waitForFunction(()=>document.querySelectorAll('.rv-row').length===1);
  assert.equal(await peer.locator('.rv-row [title="删除备份"]').count(),0);
  await until(p,async()=>{
    const live=a.tabs.active.recCur;
    return (await rs.list()).length===1 && (await rs.get(live.id)).includes('latest-7-end');
  });
  console.log(fallback?'Per-copy local records':'IndexedDB transactions',
    'preserved active ownership and contents across six deletion-first and six reminder-first races, eight queued writes, six stale reminders, four concurrent heartbeats, reload, retention and bulk deletion.');
},{secure:true,init:fallback?async page=>{
  await page.context().addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
}:undefined});
// Verify the database transaction itself on an origin without Web Locks.
// The new snapshot must survive either transaction order and quota refusal.
const independent = () => probe(async({p,context})=>{
  const b=await context.newPage();
  await b.goto(p.url());
  await ready(b);
  await ready(p);
  for(const page of [p,b])await page.evaluate(async()=>{
    window.rs=(await import('./js/recovery.js')).recoveryStore;
    window.meta={id:'ordered',session:'test',t:1,t0:1,revision:1,state:'discarded'};
    window.snapshot=JSON.stringify(__app.doc.toJSON());
    await __app.recQueue;
  });
  for(let i=0;i<12;++i) {
    await p.evaluate(()=>rs.put(meta,snapshot));
    await b.evaluate(async()=>{window.old=(await rs.list()).find(m=>m.id==='ordered')});
    const text='revision-'+i;
    await Promise.all([
      p.evaluate(text=>rs.put({...meta,state:'open',t:Date.now(),revision:2},JSON.stringify({text})),text),
      b.evaluate(()=>rs.change(old)),
    ]);
    for(const page of [p,b])assert.equal(await page.evaluate(async()=>JSON.parse(await rs.get(meta.id)).text),text);
  }
  const intact=await b.evaluate(async()=>{
    const old=await rs.get(meta.id);
    let limited=false;
    try{await rs.put(meta,'x'.repeat(1500001))}catch(e){limited=e.message.includes('空间不足')}
    return limited&&await rs.get(meta.id)===old;
  });
  assert.ok(intact);
  console.log('Independent IndexedDB transactions: 12 write/delete races and quota rollback passed.');
},{secure:true,init:async p=>{
  await p.context().addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
}});
// The real editor with a memory-only desktop peer. Change the entire pair
// after enumeration, including a case where all page-owned fields match.
const cleanup = () => probe(async({p})=>{
  await ready(p);
  const cases=JSON.parse(readFileSync(join(__dirname,'../testdata/recovery/legacy-geometry.json'),'utf8'));
  const result=await p.evaluate(async cases=>{
    const store=(await import('./js/recovery.js')).recoveryStore;
    const {parseDrawingText}=await import('./js/native-file.js');
    const db=new Map(),key='ss.autosave';
    let swap,changes=0,quota=false,onWrite;
    window.go={main:{App:{
      RecoveryList(){
        const list=[...db.values()].map(row=>row.index);
        if(swap){db.set('copy',swap);swap=null;}
        return list;
      },
      RecoveryChange(id,observed,replacement){
        changes++;
        const row=db.get(id);
        if(row?.index!==observed)return false;
        if(replacement)row.index=replacement;
        else db.delete(id);
        return true;
      },
      RecoveryCommit(id,observed,index,body){
        if(quota)throw {code:'recovery.quota'};
        const row=db.get(id);
        if((row?.index||'')!==observed)return '';
        db.set(id,{index,body:body||row?.body});
        onWrite?.();
        return index;
      },
      RecoveryRead(id,observed){
        const row=db.get(id);
        return row?.index===observed?row.body:'';
      },
    }}};
    const check=(value,where)=>{if(!value)throw Error('Recovery: '+where);};
    const meta={id:'copy',session:'owner',t:10,t0:10,state:'open',revision:4,bodySHA256:'a'.repeat(64)};
    const pair=(extra,doc)=>({index:JSON.stringify({...meta,...extra}),body:JSON.stringify(doc)});
    const swaps=[{session:'peer',revision:5},{revision:5},{},{beat:11}];
    for(const action of ['saved','discarded','retention']){
      for(const change of [null,...swaps]){
        db.clear();changes=0;
        // Establish a real writer receipt. Enumeration by itself grants no
        // right to clean up a restored or foreign copy on the next save.
        await store.put(meta,JSON.stringify(cases.valid.path),{previous:null});
        swap=change&&pair({...change,bodySHA256:'b'.repeat(64)},cases.valid['symbol-dagger']);
        const expected=swap&&{...swap};
        if(action==='saved')await a.dropSessionRecovery({recSession:'owner'});
        if(action==='discarded')await a.markRecovery('discarded','owner');
        if(action==='retention')await a.pruneRecovery();
        check(changes===1,action+' must use one comparison');
        if(change){
          check(db.get('copy')?.index===expected.index && db.get('copy')?.body===expected.body,action+' replaced original');
          check(await store.readObserved((await store.list())[0])===expected.body,action+' reread');
        }else if(action==='discarded')check(JSON.parse(db.get('copy').index).state==='discarded','discard');
        else check(db.size===0,action+' unchanged');
      }
    }
    // A backup restored after a successful cleanup is not ours, even if
    // the old session string, time and revision were all copied with it.
    db.clear();changes=0;
    await store.put(meta,JSON.stringify(cases.valid.line),{previous:null});
    await a.dropSessionRecovery({recSession:'owner'});
    check(!db.size&&changes===1,'normal save cleanup');
    db.set('copy',pair({},cases.valid.path));
    await a.dropSessionRecovery({recSession:'owner'});
    await a.markRecovery('discarded','owner');
    check(db.size===1&&changes===1,'restore after cleanup');
    // A matching session alone cannot authorize a different editor's copy.
    db.clear();changes=0;
    db.set('copy',pair({inst:'another'},cases.valid.line));
    await a.dropSessionRecovery({recSession:'owner'});
    await a.markRecovery('discarded','owner');
    check(db.size===1&&changes===0,'different window');
    const source=(doc,days=1)=>JSON.stringify({t:Date.now()-days*864e5,saved:false,name:'Legacy',doc});
    for(const [group,fixtures] of Object.entries(cases))for(const [name,doc] of Object.entries(fixtures)){
      db.clear();
      const original=source(doc);
      localStorage.setItem(key,original);
      await a.migrateAutosave();
      if(group==='invalid'){
        check(db.size===0&&localStorage.getItem(key)===original,'invalid '+name);
        continue;
      }
      check(db.size===1&&localStorage.getItem(key)===null,'migration '+name);
      const [row]=await a.pruneRecovery(),text=await store.readObserved(row);
      check(text===JSON.stringify(doc)&&!D.fromJSON(parseDrawingText(text)).isEmpty(),'reopen '+name);
    }
    db.clear();
    const old=source(cases.valid.path,31),newer=source(cases.valid['symbol-dagger']);
    localStorage.setItem(key,old);
    quota=true;await a.migrateAutosave();quota=false;
    check(!db.size&&localStorage.getItem(key)===old,'quota rollback');
    onWrite=()=>localStorage.setItem(key,newer);
    await a.migrateAutosave();onWrite=null;
    check(db.size===1&&localStorage.getItem(key)===newer,'source changed during migration');
    await a.migrateAutosave();
    check(db.size===2&&localStorage.getItem(key)===null,'retry newest source');
    const kept=await a.pruneRecovery();
    check(kept.length===1&&await store.readObserved(kept[0])===JSON.stringify(cases.valid['symbol-dagger']),'retention');
    return [Object.keys(cases.valid).length,Object.keys(cases.invalid).length];
  },cases);
  assert.deepEqual(result,[Object.keys(cases.valid).length,Object.keys(cases.invalid).length]);
  console.log('Editor cleanup and discard, replacement during retention, foreign window, migration, readback and rollback passed.',result);
},{secure:true});
// Restore the same physical backup id while the owner is still active.
// Matching names, timestamps, instance and revision cannot identify the body.
const replaceDuringEdit=fallback=>probe(async({p})=>{
  await ready(p);
  const results=await p.evaluate(async fallback=>{
    const app=window.__app,owner=app.tabs.active;
    const store=(await import('./js/recovery.js')).recoveryStore;
    const replace=async(meta,doc)=>{
      const id=meta.id;
      if(fallback){localStorage.setItem('ss.rec.copy.'+id,JSON.stringify(meta)+'\n'+doc);return;}
      await new Promise((resolve,reject)=>{
        const request=indexedDB.open('OpenDraw.Recovery',1);
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>{
          const db=request.result,tx=db.transaction('copies','readwrite');
          tx.objectStore('copies').put({id,meta,doc});
          tx.oncomplete=()=>{db.close();resolve();};
          tx.onabort=()=>{db.close();reject(tx.error);};
        };
      });
    };
    const reports=[];
    for(const mode of ['heartbeat','rolling','save','replay']){
      app.newRecoverySession();
      app.history.run(()=>app.doc.addText(10,10+app.doc.texts.size*20,'Before '+mode));
      app.setDirty(true);app.autosave.cancel?.();
      if(!await app.writeAutosave(owner))throw Error('initial write');
      const meta=owner.recCur,id=meta.id;
      const copy=(await store.get(id)).replace('Before '+mode,'Backup '+mode);
      if(!copy.includes('Backup '+mode))throw Error('missing fixture');
      if(mode==='replay')await app.dropSessionRecovery(owner);
      await replace({...meta},copy);
      if(mode==='heartbeat'){
        const now=Date.now;
        Date.now=()=>now()+70000;
        try{app.recoveryBeat();await app.recQueue;await app.recQueue;}
        finally{Date.now=now;}
      }else if(mode==='rolling'){
        app.history.run(()=>app.doc.addText(90,10,'New revision'));app.editSeq++;
        if(!await app.writeAutosave(owner))throw Error('retry did not store the edit');
      }
      if(mode==='heartbeat'||mode==='rolling'){
        const active=owner.recCur;
        if(!active||active.id===id||!(await store.get(active.id)).includes('Before '+mode))
          throw Error('wrong active receipt '+mode);
      }
      await app.dropSessionRecovery(owner);
      await app.markRecovery('discarded',meta.session);
      const saved=(await store.list()).filter(m=>m.session===meta.session);
      reports.push(saved.length===1&&saved[0].id===id&&saved[0].state==='open'&&
        await store.readObserved(saved[0])===copy);
    }
    return reports;
  },fallback);
  assert.deepEqual(results,[true,true,true,true]);
  console.log(fallback?'Local receipts':'IndexedDB receipts','kept all four restored copies.');
},{secure:true,init:fallback?async page=>{
  await page.context().addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
}:undefined});
cleanup().then(()=>replaceDuringEdit(false)).then(()=>replaceDuringEdit(true)).then(original).then(()=>competing(false)).then(()=>competing(true)).then(independent).catch(e=>{console.error(e);process.exitCode=1});
