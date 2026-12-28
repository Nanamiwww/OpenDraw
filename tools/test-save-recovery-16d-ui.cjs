// Browser fallback, desktop receipts and storage failure. Temporary contexts
// only. Native paths and documents, including all recovery data, are synthetic.
const assert=require('node:assert/strict'),fs=require('node:fs');
const probe=require('./browser-local.cjs');
const run=fallback=>probe(async({p,frame,initialize,waitForStartupRecovery})=>{
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const loaded=()=>p.evaluate(async()=>{
    const rs=(await import('./js/recovery.js')).recoveryStore;
    const N=await import('./js/native-file.js');
    if (be.desktop||rs.onDisk)throw Error('A temporary web context is required');
    const t=window.sr={rs,N,notice:[],save:be.saveFile};
    a.settings.localHistory=false;
    const show=a.ui.toast.bind(a.ui);
    a.ui.toast=(msg,...args)=>{t.notice.push(String(msg));return show(msg,...args);};
    t.rows=async owner=>{
      await a.recQueue;
      const rows=(await rs.list()).filter(m=>!owner||m.session===owner.recSession);
      return Promise.all(rows.map(async m=>{
        const text=await rs.readObserved(m),doc=D.fromJSON(N.parseDrawingText(text));
        return {state:m.state,id:m.id,name:m.name,revision:m.revision,session:m.session,
          x:[...doc.atoms.values()][0]?.x,notes:[...doc.texts.values()].map(t=>t.text),text};
      }));
    };
    t.note=name=>a.history.run(()=>a.doc.addText(30,Math.round(a.doc.texts.size*25),name));
    const d=new D(),left=d.addAtom(0,0),right=d.addAtom(17,0,{el:'F'});
    const b=d.addBond(left.id,right.id);
    b.sid=d.ensureStyle({...d.style,id:'foreground',lineWidth:1.143});
    Object.assign(left,{label:'[C,N]',cdElements:'6 7',charge:1});d.touch();
    return N.nativeText(d,D.fromJSON);
  });
  await waitForStartupRecovery();
  const supplied=await loaded();
  assert.equal(await p.evaluate(()=>!window.indexedDB),fallback);
  // Retain pending browser inputs. On cancel, supersession, read failure or
  // a rejected click there must be no active input or stale document read.
  const fileControls='body > input[type=file]';
  const baseline=await p.locator(fileControls).count();
  for(const multi of [false,true]){
    const opened=p.waitForEvent('filechooser');
    await p.evaluate(multi=>{window.waitForPick=be[multi?'openFiles':'openFile'](a.fileFilters('open'));},multi);
    const picker=await opened;
    assert.equal(picker.isMultiple(),multi);
    assert.equal(await p.locator(fileControls).count(),baseline+1);
    await picker.element().evaluate(input=>input.dispatchEvent(new Event('cancel')));
    assert.deepEqual(await p.evaluate(()=>waitForPick),multi?[]:null);
    assert.equal(await p.locator(fileControls).count(),baseline);
  }
  assert.deepEqual(await p.evaluate(async()=>{
    const proto=HTMLInputElement.prototype,click=proto.click;
    const tests=[],pending=[],filters=a.fileFilters('open');
    try{
      proto.click=function(){pending.push(this);};
      const a1=be.openFiles(filters),a2=be.openFile(filters);
      const stale=await a1;
      tests.push(stale.length===0&&!pending[0].isConnected&&pending[1].isConnected);
      Object.defineProperty(pending[1],'files',{value:[{name:'broken.mol',size:20,arrayBuffer:async()=>{throw Error('read test');}}]});
      pending[1].dispatchEvent(new Event('change'));
      try{await a2;}catch(e){tests.push(e.message==='read test'&&!pending[1].isConnected);}
      proto.click=function(){throw Error('blocked test');};
      try{await be.openFiles(filters);}catch(e){tests.push(e.message==='blocked test');}
      return tests;
    }finally{proto.click=click;}
  }),[true,true,true]);
  assert.equal(await p.locator(fileControls).count(),baseline);
  const oldKey=p.waitForEvent('filechooser');
  await key('Control+o');
  await(await oldKey).setFiles({name:'A.chemdoc',mimeType:'application/octet-stream',buffer:Buffer.from(supplied)});
  await p.waitForFunction(()=>a.doc.atoms.size===2&&a.fileName==='A'&&a.tabs.available());
  await p.evaluate(()=>{sr.A=a.tabs.active;});
  const download=async(closing=false)=>{
    const event=p.waitForEvent('download');
    if(closing){
      await key('Control+w');
      await p.locator('.dialog .dfoot .primary').click();
    }else await key('Control+s');
    const receipt=await event;
    const text=fs.readFileSync(await receipt.path(),'utf8');
    await p.waitForFunction(()=>a.tabs.available()&&a.tabs.items.every(t=>!t.pendingFileSave));
    return text;
  };
  const rows=owner=>p.evaluate(owner=>sr.rows(sr[owner]),owner);
  const single=async(owner,state,x)=>{
    const list=await rows(owner);
    assert.equal(list.length,1);
    assert.equal(list[0].state,state);
    if(x!==undefined)assert.equal(list[0].x,x);
    return list[0];
  };
  // Downloading a file unchanged must not silently create a durable copy.
  await download();
  assert.equal((await rows()).length,0);
  await key('Control+a');await key('ArrowRight');
  await p.evaluate(async()=>{await a.writeAutosave();a.recCur.t0-=11*60000;});
  await key('ArrowRight');await p.evaluate(()=>a.writeAutosave());
  assert.equal((await rows('A')).length,2);
  const bytes=await download();
  let current=await single('A','download',2);
  assert.equal(current.text,bytes);
  for(let i=0;i<4;i++){
    assert.equal(await download(),bytes);
    const next=await single('A','download',2);
    assert.equal(next.revision,current.revision+1);
    assert.equal(current.id===next.id,!fallback);
    current=next;
  }
  assert(await p.evaluate(()=>!a.dirty&&sr.notice.at(-1).includes('已发起下载')&&!sr.notice.some(n=>n.startsWith('已保存：'))));
  await key('ArrowRight');await p.evaluate(()=>a.writeAutosave());
  await single('A','open',3);
  await key('Control+z');
  assert.equal((await single('A','download',2)).text,bytes);
  await key('Control+y');await p.evaluate(()=>a.writeAutosave());
  await single('A','open',3);
  // Different tabs, different receipts. Closing with Save is a single click.
  await key('Control+n');
  await p.evaluate(()=>{sr.B=a.tabs.active;a.fileName='B';sr.note('B only');});
  const bText=await download(true);
  assert.equal((await single('B','download')).text,bText);
  const notices=await p.locator('#toasts .toast').allTextContents();
  assert(notices.filter(v=>v.includes('已发起下载')).length<=1,'No stack of earlier downloads');
  await single('A','open',3);
  const aText=await download(true);
  assert.equal((await single('A','download',3)).text,aText);
  assert(await p.evaluate(()=>a.doc.isEmpty()&&a.tabs.items.length===1&&!a.dirty&&!a.ui.modal));
  // Reopen the real recovery UI in a new renderer. The menu must distinguish
  // a requested download from an interrupted or concurrently edited drawing.
  await initialize();await waitForStartupRecovery();await loaded();
  await p.locator('#menubar button').getByText('文件',{exact:true}).click();
  await p.locator('#popups .mi-label').getByText('历史与恢复',{exact:true}).hover();
  await p.locator('#popups .mi-label').getByText('恢复未保存的绘图…',{exact:true}).click();
  const row=name=>p.locator('.rv-row').filter({has:p.getByText(name,{exact:true})});
  for(const name of ['A','B'])assert.equal(await row(name).locator('.rv-state').innerText(),'已发起下载');
  await row('B').locator('button[title="删除备份"]').click();
  await row('B').waitFor({state:'detached'});
  await row('A').locator('.rv-act .primary').click();
  await p.waitForFunction(()=>a.doc.atoms.size===2&&a.dirty&&a.recCur);
  assert.equal(await p.evaluate(()=>sr.N.nativeText(a.doc,D.fromJSON)),aText);
  assert.equal(await p.evaluate(()=>[...a.doc.atoms.values()][0].charge),1);
  console.log((fallback?'Local storage':'IndexedDB')+' passed. Browser download, no extra copy for unedited files, rolling retention, undo, redo, two tabs, close, delete and manual restore.');
  if(fallback)return;

  // Fail a write while a second tab is active. Count explicit writes, not the
  // automatic flush already dispatched by the tab switch.
  const deferred=async()=>{
    await p.evaluate(()=>{
      sr.failedOwner=a.tabs.active;
      sr.release=null;
      be.saveFile=o=>new Promise((resolve,reject)=>{sr.request=o;sr.release=()=>reject(Error('Synthetic storage failure'));});
    });
    await key('Control+s');
    await p.waitForFunction(()=>!!sr.release);
  };
  await deferred();
  await p.evaluate(()=>{sr.note('after submission');a.autosave.cancel();});
  await key('Control+n');
  await p.evaluate(async()=>{
    sr.other=a.tabs.active;sr.note('unrelated tab');a.autosave.cancel();await a.recQueue;
    sr.explicit=[];
    const original=a.writeAutosave;
    a.writeAutosave=function(owner,options){if(!options?.automatic)sr.explicit.push(owner===sr.failedOwner);return original.apply(this,arguments);};
    sr.release();
  });
  await p.waitForFunction(()=>!sr.failedOwner.pendingFileSave);
  assert.deepEqual(await p.evaluate(()=>sr.explicit),[true]);
  assert.deepEqual((await single('failedOwner','open')).notes,['after submission']);
  assert.equal((await rows('other')).length,0);
  // A gesture started after submission must never leak uncommitted content.
  await deferred();
  await p.evaluate(()=>{
    sr.note('committed');a.autosave.cancel();
    a.history.begin();a.doc.addText(40,55,'preview only');sr.release();
  });
  await p.waitForFunction(()=>!sr.failedOwner.pendingFileSave);
  assert.deepEqual((await single('other','open')).notes,['unrelated tab','committed']);
  await p.evaluate(()=>{a.history.cancel();be.saveFile=sr.save;});
  console.log('Failed saves retained the latest committed owner state, including tab switch and pending preview.');

  // Real browser bridge with a temporary Wails peer and no file system.
  const host=await p.evaluate(async()=>{
    const calls=[];
    window.go={main:{App:{
      SaveDocument(o){calls.push(o);return {Path:'mock.chemdoc',Revision:'r1'};},
      SetDirty(){},SaveSettings(){}
    }}};
    const notice=sr.notice.length;
    const ok=await a.save();await a.recQueue;
    const result=[ok,a.dirty,(await sr.rows(sr.other)).length,(await sr.rows(sr.failedOwner)).length,calls.length,
      sr.notice.slice(notice).some(m=>m.startsWith('已保存：')),sr.other.fileRevisions.get('mock.chemdoc')];
    delete window.go;
    return result;
  });
  // failedOwner above is the same as other after the second submission.
  assert.deepEqual(host,[true,false,0,0,1,true,'r1']);
  assert.equal((await rows()).filter(m=>m.state==='open'&&m.notes.includes('after submission')).length,1);
  console.log('Confirmed native save cleared only its owner and retained the revision receipt.');

  // A blocked recovery write cannot quietly close the editor or remove a
  // previous valid copy. A subsequent explicit close must not trigger a loop.
  await p.evaluate(async()=>{
    a.fileName='quota';sr.note('durable');await a.writeAutosave();
    sr.originalPut=a.putCopy;a.putCopy=async()=>{throw Error('Synthetic quota');};
    sr.note('needs space');a.autosave.cancel();
  });
  const previous=await single('other','open');
  await download(true);
  assert(await p.evaluate(()=>a.tabs.active===sr.other&&!a.ui.modal&&sr.notice.some(m=>m.includes('无法确认恢复副本'))));
  assert.equal((await single('other','open')).text,previous.text);
  await key('Control+w');
  assert(await p.evaluate(()=>a.tabs.active!==sr.other&&a.tabs.available()));
  console.log('On recovery failure the user can check the download before a separate explicit close. Previous backup intact.');
},{init:async p=>{
  if(fallback)await p.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true}));
}});
(async()=>{await run(false);await run(true);})().catch(err=>{console.error(err);process.exitCode=1;});
