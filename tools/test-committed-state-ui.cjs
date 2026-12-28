// A drawing, its automatic recovery copy and the Office object must not
// disagree when a gesture outlives a timer. Intercept file/Office writes.
const fs=require('node:fs'),assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  const sample=fs.readFileSync('examples/linked-yield.chemdoc','utf8');
  await p.evaluate(async text=>{
    window.rs=(await import('./js/recovery.js')).recoveryStore;
    // Key insertion order of newly typed text can change on readback.
    window.raw=d=>JSON.stringify(d.toJSON(),(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
      Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v);
    window.backup=async (t=a.tabs.active)=>{
      await a.recQueue;
      const m=(await rs.list()).filter(x=>x.session===t.recSession);
      if(m.length!==1)throw Error('Recovery copies: '+m.length);
      return raw(D.fromJSON(JSON.parse(await rs.get(m[0].id))));
    };
    window.before=()=>a.history.run(()=>a.doc.addText(16,87,'Committed'));
    window.logs=[];window.files=[];
    be.saveFile=async o=>{files.push(o.data);return 'demo.chemdoc';};
    be.embedReady=be.on=()=>{};
    const receipt=kind=>async(json,emf,session,seq)=>{
      const d=D.fromJSON(JSON.parse(json));
      logs.push({kind,seq,json,emf:Array.from(emf),session,working:!!a.history.pending,
        atoms:d.atoms.size,rows:d.measurements.size});
    };
    be.embedSync=receipt('sync');be.embedUpdate=receipt('update');
    a.replaceDoc(D.fromJSON(JSON.parse(text)));a.setDirty(false);
    a.editor.fit();a.editor.setTool({kind:'erase'});
  },sample);
  const drawing=()=>p.evaluate(()=>raw(a.doc));
  const erase=async()=>{
    await frame();
    const [x,y]=await p.evaluate(()=>{
      const ed=a.editor,r=ed.svg.getBoundingClientRect(),q=ed.toScreen(a.doc.atoms.get(13));
      return [r.left+q.x,r.top+q.y];
    });
    await p.mouse.move(x,y);await p.mouse.down();
    assert.deepEqual(await p.evaluate(()=>[a.editor.drag?.kind,!!a.history.pending,a.doc.atoms.has(13)]),['erase',true,false]);
  };
  const cancel=async()=>{await p.keyboard.press('Escape');await p.mouse.up();await frame();};
  await p.evaluate(()=>before());
  const original=await drawing();
  await erase();
  // Real 1500 ms debounce, not a call to the periodic flush helper.
  await p.waitForFunction(()=>a.tabs.active.recoverySeq===a.editSeq);
  assert.equal(await p.evaluate(()=>backup()),original);
  assert.deepEqual(await p.evaluate(async()=>[await a.writeDoc('demo.chemdoc'),await a.saveCopyAs(),files.length]),[false,false,0]);
  await cancel();
  assert.equal(await drawing(),original);
  assert.equal(await p.evaluate(()=>{a.flushRecovery();return backup();}),original);
  // If the user releases instead, back up the deletion, then the undo.
  await erase();await p.mouse.up();await frame();
  const smaller=await drawing();assert.notEqual(smaller,original);
  assert.equal(await p.evaluate(()=>{a.flushRecovery();return backup();}),smaller);
  await p.evaluate(()=>a.history.undo());
  assert.equal(await drawing(),original);
  await erase();
  assert.equal(await p.evaluate(async()=>{
    const owner=a.tabs.active;a.flushRecovery();a.editor.cancelDrag();
    await a.newDoc();return backup(owner);
  }),original);
  await p.mouse.up();
  // A disk receipt during a preview records the commit that was actually
  // submitted. Cancel does not create a dirty tab or an extra undo entry.
  await p.evaluate(async text=>{
    a.replaceDoc(D.fromJSON(JSON.parse(text)));a.editor.fit();a.editor.setTool({kind:'erase'});before();
    be.saveFile=async o=>{files.push(o.data);return new Promise(r=>window.ack=r);};
    window.writing=a.writeDoc('test.chemdoc');
  },sample);
  await p.waitForFunction(()=>window.ack);
  await erase();
  assert(await p.evaluate(async()=>{ack('test.chemdoc');return writing;}));
  await cancel();
  assert.deepEqual(await p.evaluate(()=>[a.dirty,raw(D.fromJSON(JSON.parse(files[0])))===raw(a.doc),a.history.marks.length]),[false,true,1]);
  // Hold the pending gesture across the immediate sync and its 400 ms
  // retry. Use real EMF generation. Neither call can expose the preview.
  await p.evaluate(text=>{
    a.startEmbedded({HostApp:'Word',HostDoc:'demo.docx',Session:'demo',Doc:text});
    a.editor.setTool({kind:'erase'});before();a.history.begin();
  },sample);
  await erase();
  await p.waitForTimeout(620);
  assert.deepEqual(await p.evaluate(async()=>[await a.updateEmbedded(),logs.length]),[false,0]);
  await cancel();
  await p.waitForFunction(()=>logs.length===1);
  assert(await p.evaluate(()=>a.updateEmbedded()));
  const [sync,update]=await p.evaluate(()=>logs);
  assert.equal(sync.kind,'sync');assert.equal(update.kind,'update');
  assert.deepEqual([sync.atoms,sync.rows,sync.working],[14,4,false]);
  assert(sync.emf.length>100);
  assert.deepEqual({...sync,kind:'update'},update);
  // Cancel *after* sync. History rebuilds text, arrows and colors in
  // reader order. The host compares bytes, including the EMF, at equal seq.
  await p.evaluate(()=>a.history.run(()=>{
    a.doc.addText(24,100,'Additional');a.doc.addArrow(20,103,56,103);
    a.doc.atoms.get(13).color='#334455';a.doc.bonds.get(19).color='#387071';a.doc.touch();
  }));
  await p.waitForFunction(()=>logs.length===3);
  await erase();await cancel();
  assert(await p.evaluate(()=>a.updateEmbedded()));
  const [prior,later]=await p.evaluate(()=>logs.splice(2));
  assert.equal(prior.kind,'sync');assert.equal(later.kind,'update');
  assert.deepEqual({...prior,kind:'update'},later);
  // A gesture that starts during an asynchronous identity check is also excluded.
  await p.evaluate(()=>{
    window.realCheck=a.embeddedNamesReady;
    a.embeddedNamesReady=()=>new Promise(r=>window.finishCheck=r);
    before();a.embedSyncSoon.cancel();window.pendingSync=a.embedSync();
  });
  await erase();
  await p.evaluate(async()=>{a.embeddedNamesReady=realCheck;finishCheck(true);await pendingSync;});
  assert.equal(await p.evaluate(()=>logs.length),2);
  await cancel();await p.waitForFunction(()=>logs.length===3);
  const third=await p.evaluate(()=>logs[2]);
  assert(third.seq>update.seq&&!third.working);assert.equal(third.rows,4);
  await erase();await p.mouse.up();await p.waitForFunction(()=>logs.length===4);
  const fourth=await p.evaluate(()=>logs[3]);
  assert.deepEqual([fourth.seq>third.seq,fourth.atoms,fourth.rows,fourth.working],[true,13,3,false]);
  await p.evaluate(()=>a.history.undo());await p.waitForFunction(()=>logs.length===5);
  assert.deepEqual(await p.evaluate(()=>[logs[4].seq>logs[3].seq,logs[4].rows,logs[4].json===logs[2].json]),[true,4,true]);
  // A tracked record can acquire its derived SMILES after the host has
  // already acknowledged the working copy. Preserve that exact pair and
  // carry the new identity forward on the next user edit.
  await p.evaluate(async()=>{
    const R=await import('./js/rdkit.js'),{trackRecords}=await import('./js/identity.js');
    const {officeData}=await import('./js/office-copy.js');
    const rd=R.rdkit();if(!rd)throw Error('RDKit not loaded');
    R.setRDKit(null);window.warmup=()=>{R.setRDKit(rd);a.backfillIdentity();};
    const d=new D(),rec=d.addRecord('702',[['PUBCHEM_COMPOUND_CID','702']]),opts={rec:rec.id};
    const ids=[d.addAtom(-20,0,opts),d.addAtom(0,10,opts),d.addAtom(20,0,{...opts,el:'O'})].map(t=>t.id);
    d.addBond(ids[0],ids[1]);d.addBond(ids[1],ids[2]);trackRecords(d);
    const Doc=officeData(d,d.extract({atoms:ids}),{records:true}).doc;
    a.startEmbedded({HostApp:'PowerPoint',HostDoc:'test.pptx',Session:'later',Doc});
    window.record=()=>[...a.doc.records.values()][0];
    logs.length=0;before();
  });
  await p.waitForFunction(()=>logs.length===1);
  const cold=await p.evaluate(()=>logs[0]);
  assert.equal(cold.kind,'sync');assert.equal(cold.session,'later');
  assert.equal(JSON.parse(cold.json).records[0].src.smi,undefined);
  await p.evaluate(()=>warmup());
  await p.waitForFunction(()=>record().src.smi==='CCO');
  assert(await p.evaluate(()=>a.updateEmbedded()));
  assert.deepEqual(await p.evaluate(()=>logs[1]),{...cold,kind:'update'});
  await p.evaluate(()=>before());
  await p.waitForFunction(()=>logs.length===3);
  const warm=await p.evaluate(()=>logs[2]);
  assert(warm.seq>cold.seq);assert.equal(JSON.parse(warm.json).records[0].src.smi,'CCO');
  // A different change outside history is not backfill. Neither Update
  // nor Close may quietly approve a different drawing at the same seq.
  assert.deepEqual(await p.evaluate(async()=>{
    let closed=false;be.ackClose=()=>{};be.embedClose=async()=>{closed=true;};
    record().props.push(['smi','not backfill']);a.doc.touch();
    const ok=await a.updateEmbedded();await a.closeEmbedded(true);
    return [ok,closed,logs.length,a.embed.closing,a.dirty,!!a.ui.editLocked];
  }),[false,false,3,false,true,false]);
  assert(await p.evaluate(()=>{record().props.pop();a.doc.touch();return a.updateEmbedded();}));
  assert.deepEqual(await p.evaluate(()=>logs[3]),{...warm,kind:'update'});
  // Simulate a host that asks to save just after an undo. Even with a
  // clean history mark, its working copy can still contain the deleted text.
  await p.evaluate(text=>{
    window.notices=[];window.done=0;
    window.sendSync=be.embedSync;window.sendUpdate=be.embedUpdate;
    be.embedAdvance=(session,seq)=>notices.push([session,seq]);
    be.embedDone=()=>done++;
    window.newObject=(session)=>{
      a.startEmbedded({HostApp:'Word',HostDoc:'undo.docx',Session:session,Doc:text});
      logs.length=0;notices.length=0;
      window.savedDrawing=raw(a.doc);
      a.history.run(()=>a.doc.addText(70,32,'Revoked text'));
    };
    newObject('undo');
  },sample);
  await p.waitForFunction(()=>logs.length===1);
  const seq=await p.evaluate(()=>logs[0].seq);
  assert(await p.evaluate(()=>logs[0].json.includes('Revoked text')));
  assert.deepEqual(await p.evaluate(async()=>{
    await a.writeAutosave();a.history.undo();window.question=a.ui.askSave('demo');
    return [notices,a.dirty,await backup()===savedDrawing];
  }),[[['undo',seq],['undo',seq+1]],false,true]);
  await p.waitForTimeout(620);
  assert.equal(await p.evaluate(()=>logs.length),1);
  await p.evaluate(()=>a.ui.closeModal('cancel'));
  await p.waitForFunction(()=>logs.length===2);
  assert.deepEqual(await p.evaluate(()=>[logs[1].seq,logs[1].json.includes('Revoked text'),a.embedSyncedSeq]),[seq+1,false,seq+1]);
  // Start an explicit update, then undo before Word acknowledges it. The
  // delayed receipt describes the previous position, never the active one.
  await p.evaluate(()=>{
    newObject('late');
    be.embedUpdate=async(...args)=>{await sendUpdate(...args);await new Promise(r=>window.lateAck=r);};
    window.pendingUpdate=a.updateEmbedded();
  });
  await p.waitForFunction(()=>window.lateAck);
  assert.deepEqual(await p.evaluate(async()=>{
    a.history.undo();window.question=a.ui.askSave('demo');lateAck();
    await pendingUpdate;
    return [a.dirty,a.embedWrittenSeq===a.editSeq-1,a.history.savedMark===a.history.redoMarks.at(-1),await backup()===savedDrawing];
  }),[true,true,true,true]);
  await p.waitForTimeout(620);
  assert.equal(await p.evaluate(()=>logs.length),1);
  await p.evaluate(()=>a.ui.closeModal('cancel'));
  await p.waitForFunction(()=>logs.length===2);
  assert.deepEqual(await p.evaluate(()=>[logs[1].json.includes('Revoked text'),a.embedSyncedSeq===a.editSeq,a.dirty]),[false,true,true]);
  // A bridge failure gets a bounded retry of the same authorized drawing.
  await p.evaluate(()=>{
    be.embedUpdate=sendUpdate;
    window.failed=[];
    be.embedSync=async(...args)=>{if(failed.length<2){failed.push(args);throw Error('temporary');}await sendSync(...args);};
    a.history.redo();
  });
  await p.waitForFunction(()=>logs.length===3);
  assert.deepEqual(await p.evaluate(()=>[failed.length,failed.every(([json,emf,s,seq])=>json===logs[2].json&&s==='late'&&seq===logs[2].seq),
    logs[2].json.includes('Revoked text'),a.dirty]),[2,true,true,false]);
  // A slow Office call cannot accumulate a queue of obsolete pictures.
  await p.evaluate(()=>{
    let n=0;be.embedSync=async(...args)=>{await sendSync(...args);if(++n===1)await new Promise(r=>window.releaseBurst=r);};
    newObject('burst');
  });
  await p.waitForFunction(()=>window.releaseBurst);
  await p.evaluate(async()=>{
    for(let i=0;i<12;i++){
      a.history.run(()=>a.doc.addText(70,50+i*11,'Step '+i));
      await new Promise(r=>setTimeout(r,8));
    }
  });
  assert.deepEqual(await p.evaluate(()=>[logs.length,notices.length]),[1,13]);
  await p.evaluate(()=>releaseBurst());await p.waitForFunction(()=>logs.length===2);
  assert.deepEqual(await p.evaluate(()=>[logs[1].seq===a.editSeq,logs[1].json.includes('Step 11'),a.embedSyncedSeq===a.editSeq]),[true,true,true]);
  // A close notification can beat even the immediate sync after undo.
  // Hold its receipt and make sure the exact prior drawing is recoverable,
  // including after a pagehide and the obsolete receipt.
  await p.evaluate(()=>{be.embedSync=sendSync;newObject('early');});
  await p.waitForFunction(()=>logs.length===1);
  await p.evaluate(async()=>{
    await a.writeAutosave();
    be.embedSync=()=>new Promise(r=>window.held=r);
    a.history.undo();
  });
  await p.waitForFunction(()=>window.held);
  assert.deepEqual(await p.evaluate(async()=>{
    await a.onEmbedEnded('saved');held();a.flushRecovery();await a.recQueue;
    const copies=(await rs.list()).filter(x=>x.session===a.recSession);
    return [done,a.dirty,a.embedSyncedSeq<a.editSeq,await backup()===savedDrawing,copies[0]?.state];
  }),[1,false,true,true,'discarded']);
  // A positively acknowledged save, in contrast, removes this session's
  // recovery records and a pagehide must not recreate them.
  await p.evaluate(()=>{a.ui.unlockEditing();be.embedSync=sendSync;newObject('saved');});
  await p.waitForFunction(()=>logs.length===1);
  assert.deepEqual(await p.evaluate(async()=>{
    await a.writeAutosave();a.history.undo();
    await new Promise(r=>setTimeout(r,60));
    await a.onEmbedEnded('saved');a.flushRecovery();await a.recQueue;
    return [done,a.dirty,a.embedWrittenSeq===a.editSeq,(await rs.list()).filter(x=>x.session===a.recSession).length];
  }),[2,false,true,0]);
  console.log('Committed-only recovery, delayed receipts, OLE save/close, modal retry, tab switch and undo passed.');
},{secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
