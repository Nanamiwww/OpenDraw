// Real editor and recovery queue. The Wails peer and clipboard are in memory.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {createHash} = require('node:crypto');
require('./browser-local.cjs')(async ({p,initialize,waitForStartupRecovery}) => {
  await waitForStartupRecovery();
  const recent = await p.evaluate(async () => {
    window.calls = {clear:0, save:[], copied:0, settings:0, errors:[]};
    window.host = {
      ClearTrustedFiles() { if (++calls.clear === 1) throw {code:'file.denied'}; },
      RecoveryList() { return []; },
      RecoveryCommit() { throw {code:'recovery.quota'}; },
      SaveDocument(r) { calls.save.push(r); return {Path:'', Revision:''}; },
      CopyToClipboard() { calls.copied++; },
      SetDirty() {}
    };
    window.go = {main:{App:host}};
    a.ui.desktop = true;
    a.settings.recent = ['C:\\synthetic\\sample.chemdoc'];
    a.saveSettings = () => { calls.settings++; };
    a.ui.toast = (msg, kind, action) => { calls.errors.push(msg); window.lastAction = action; };
    const menu = () => a.ui.rawMenuDefs().flatMap(m => m.items).find(m => m.label === '最近打开').sub;
    const clear = () => menu().find(item => item.label === '清空最近记录与历史读取授权').run();
    await clear();
    const failed = [a.settings.recent.length,calls.settings,calls.errors.at(-1)];
    await clear();
    const done = [a.settings.recent.length,calls.settings,calls.clear,menu().some(item => item.disabled)];
    return {failed, done};
  });
  assert.deepEqual(recent.failed,[1,0,'无法清空最近记录。请稍后重试。']);
  assert.deepEqual(recent.done,[0,1,2,true]);
  const backup = await p.evaluate(async () => {
    a.doc.addAtom(5, 5, {el:'C'});
    a.setDirty(true);
    const owner = a.tabs.active;
    const fail = async () => {
      a.recFailed = false;
      window.lastAction = null;
      await a.writeAutosave(owner);
      await a.recQueue;
      return window.lastAction;
    };
    const first = await fail();
    const message = calls.errors.at(-1);
    const accepted = await first.run();
    const cancelled = [accepted, a.dirty, calls.save.length, calls.save[0].Path, owner.recCur === null || !owner.recCur];
    const second = await fail();
    a.tabs.create({name:'other'});
    await second.run();
    const other = await fail();
    a.tabs.activate(owner);
    const third = await fail();
    const doc = owner.doc;
    owner.doc = a.freshDoc();
    await third.run();
    owner.doc = doc;
    const fourth = await fail();
    owner.recSession += 'x';
    await fourth.run();
    const count = calls.save.length;
    a.setDirty(false);
    return {message, action:first.label, cancelled, other:!!other, count};
  });
  assert.match(backup.message, /恢复空间不足/);
  assert.equal(backup.action, '另存为副本');
  assert.deepEqual(backup.cancelled,[false,true,1,'',true]);
  assert.equal(backup.other,false);
  assert.equal(backup.count,1,'stale actions must not save another tab, document or recovery session');
  const limits = await p.evaluate(async () => {
    const {checkExportSize, checkClipboardSize} = await import('./js/backend.js');
    const MiB=1024*1024, bytes=new Uint8Array(192*MiB+1);
    const at=n=>bytes.subarray(0,n);
    const denied=async fn=>{try{await fn();return false;}catch(e){return /过大/.test(e.message);}};
    for(const [ext,size] of [['PNG',192],['tiff',192],['PDF',192],['zip',128],['cube',128],['svg',128],['csv',64]]){
      checkExportSize('demo.'+ext,at(size*MiB));
      if(!await denied(()=>be.saveFile({defaultName:'demo.'+ext,data:at(size*MiB+1)})))return 'export '+ext;
    }
    checkClipboardSize({png:at(64*MiB),cdx:at(64*MiB)});
    if(!await denied(()=>be.copy({png:at(64*MiB),cdx:at(64*MiB),fragment:'x'})))return 'sum';
    if(!await denied(()=>be.copy({emf:at(32*MiB+1)})))return 'emf';
    if(!await denied(()=>be.copyOle({doc:'{}',emf:at(32*MiB+1)})))return 'OLE';
    await be.copy({text:'1H 水'});
    return calls.copied;
  });
  assert.equal(limits, 1);
  console.log('Recent-file revocation failure/success, recovery quota, canceled Save As, stale tab/document/session actions and export/clipboard budgets passed.');

  // Exercise the real import modal, model, document tabs, queues, bridge
  // and close flow. Only the native picker, storage and quit are simulated.
  await initialize();
  await waitForStartupRecovery();
  const samples = ['aspirin','reaction-worksheet','synthetic-record','linked-yield'].map((name,i) => {
    const bytes = readFileSync(join(__dirname,'../examples',name+'.chemdoc'));
    const Name = String.fromCharCode(65+i)+'.chemdoc', Path = 'C:\\synthetic\\'+Name;
    return {Name,Path,Text:bytes.toString('utf8'),Revision:createHash('sha256').update(bytes).digest('hex')};
  });
  const paths = samples.map(f => f.Path);
  await p.evaluate(async files => {
    const c = window.fileCalls = { files, next:1, confirm:[], dismiss:[], saves:[], quit:0, reads:0, mode:'' };
    a.settings.recent = [];
    a.settings.localHistory = false;
    a.saveSettings = () => {};
    a.writeAutosave = async () => true;
    a.dropSessionRecovery = async () => {};
    window.go = {main:{App:{
      SetDirty(){}, AckClose(){}, ForceQuit(){c.quit++;},
      OpenFile(){return c.picked;},
      ConfirmImport(id,path,open){
        c.confirm.push({id,path,open});
        if (id!==c.picked.ImportID || path!==c.picked.Path || c.dismiss.includes(id)) throw Error('wrong selection');
        if (c.mode==='changed') throw {code:'file.changed'};
        if (c.mode==='alias') return {Existing:files[1].Path};
        const receipt = {Path:path,Revision:files[c.next].Revision};
        if (c.mode==='delayed') return new Promise(resolve=>{c.release=()=>resolve(receipt);});
        return receipt;
      },
      DismissImport(id){c.dismiss.push(id);},
      ReadFile(path){c.reads++;return files.find(f=>f.Path===path);},
      MatchOpenFile(){return '';},
      SaveDocument(req){
        c.saves.push(req);
        return c.mode==='close'?{Path:req.Path,Revision:'c'.repeat(64)}:{Path:''};
      },
      SaveFile(req){c.saves.push(req);return '';},
    }}};
    a.loadFileData(files[0]);
    c.owner = a.tabs.active;
    c.initialAtoms = a.doc.atoms.size;
    c.pick = (next,mode='') => {
      c.mode=mode; c.next=next;
      c.picked={...files[next],Revision:'',ImportID:'request-'+c.dismiss.length};
      if(mode==='alias') c.picked.Path='C:\\synthetic\\alias.chemdoc';
      if(mode==='browser'){ c.picked.Path=''; delete c.picked.ImportID; }
      c.action=a.importFile();
    };
  },samples);
  const choose=async (next,button,mode='')=>{
    await p.evaluate(([n,m])=>fileCalls.pick(n,m),[next,mode]);
    const dialog = p.getByRole('dialog',{name:'导入图稿'});
    await dialog.getByRole('button',{name:button,exact:true}).click();
    if(mode!=='delayed') await p.evaluate(()=>fileCalls.action);
  };
  await choose(1,'取消');
  await choose(1,'仅插入图稿');
  const insert = await p.evaluate(()=>[fileCalls.confirm.length,fileCalls.dismiss.length,a.tabs.items.length,
    a.doc.atoms.size>fileCalls.initialAtoms,a.settings.recent,fileCalls.owner.fileRevisions.size]);
  assert.deepEqual(insert,[0,2,1,true,[paths[0]],1]);
  await choose(1,'打开文件','changed');
  assert.deepEqual(await p.evaluate(()=>[a.tabs.items.length,a.settings.recent,fileCalls.dismiss.length,!!a.ui.editLocked]),[1,[paths[0]],3,false]);
  await choose(1,'打开文件','delayed');
  await p.waitForFunction(()=>!!fileCalls.release);
  const waiting = await p.evaluate(async()=>{
    const c=fileCalls;
    c.during = a.queueFileSave({path:c.owner.filePath,documentSave:true,defaultName:'A.chemdoc',data:c.files[0].Text});
    await Promise.resolve();
    return [c.saves.length,!!a.ui.editLocked,a.tabs.items.length];
  });
  assert.deepEqual(waiting,[0,true,1]);
  const during = await p.evaluate(async()=>{
    const c=fileCalls;
    c.release(); await c.action; await c.during;
    return [c.confirm.at(-1).open,c.saves[0].BlockedPaths,c.saves[0].ExpectedRevisions[0].Revision,
      a.filePath,a.tabs.active.fileRevisions.get(a.filePath),a.settings.recent[0],!!a.ui.editLocked];
  });
  assert.deepEqual(during,[[paths[0]],[paths[1]],samples[0].Revision,paths[1],samples[1].Revision,paths[1],false]);
  await choose(2,'打开文件');
  await choose(3,'打开文件');
  await choose(1,'打开文件','alias');
  const opened=await p.evaluate(()=>[a.tabs.items.map(t=>[t.filePath,t.fileRevisions.get(t.filePath)]),
    a.filePath,fileCalls.confirm.at(-1).open,fileCalls.dismiss.length,a.settings.recent]);
  assert.deepEqual(opened,[samples.map(f=>[f.Path,f.Revision]),paths[1],paths,7,[...paths].reverse()]);
  const peer=await p.evaluate(async()=>{
    const c=fileCalls;
    c.mode='';
    a.tabs.activate(c.owner);
    await a.save(); await a.saveAs();
    await a.queueFileSave({path:'',defaultName:'picture.svg',data:'<svg/>'});
    return c.saves.slice(-3).map(s=>[s.Path,s.BlockedPaths,s.ExpectedRevisions.map(r=>r.Path)]);
  });
  assert.deepEqual(peer,[[paths[0],paths.slice(1),[paths[0]]],['',paths.slice(1),[paths[0]]],['',paths.slice(1),[]]]);
  const history=await p.evaluate(async()=>{
    const c=fileCalls;
    const b=a.tabs.find(c.files[1].Path);
    if(!await a.tabs.close(b)) throw Error('could not close confirmed tab');
    await a.openRecent(c.files[1].Path);
    return [c.reads,a.filePath,a.tabs.active.fileRevisions.get(a.filePath),a.tabs.items.length];
  });
  assert.deepEqual(history,[1,paths[1],samples[1].Revision,4]);
  await choose(2,'打开文件','browser');
  assert.deepEqual(await p.evaluate(()=>[a.tabs.items.length,a.filePath,a.sourcePath,a.tabs.active.fileRevisions.size,
    fileCalls.confirm.length,fileCalls.dismiss.length,a.settings.recent.includes('')]),[5,'','',0,5,7,false]);
  await p.evaluate(()=>{
    const c=fileCalls;
    c.mode='close';
    c.closing=a.tabs.closeWindow();
  });
  await p.getByRole('dialog',{name:'保存更改？'}).getByRole('button',{name:'保存',exact:true}).click();
  const close=await p.evaluate(async()=>{
    const c=fileCalls;
    await c.closing;
    const last=c.saves.at(-1);
    return [c.quit,c.owner.dirty,last.Path,last.BlockedPaths.sort(),last.ExpectedRevisions[0].Revision];
  });
  assert.deepEqual(close,[1,false,paths[0],paths.slice(1),samples[0].Revision]);
  console.log('Import cancel/insert/open, changed source, queued peer save, alias activation, history, browser copy and save on window close passed.');
});
