// Local browser only. All Office handoffs terminate in this page, and
// recovery storage is the temporary browser context's IndexedDB.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame,waitForStartupRecovery})=>{
  // These abandoned records are inserted by this test. Finish scanning
  // real startup state first, then exercise a stale dialog explicitly.
  await waitForStartupRecovery();
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const menu=async(sub,item)=>{
    await p.locator('#menubar button').getByText('文件',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText(sub,{exact:true}).hover();
    await p.locator('#popups .mi-label').getByText(item,{exact:true}).click();
  };
  const load=async(name,content,insert=false)=>{
    await p.waitForFunction(()=>a.tabs.available());
    const event=p.waitForEvent('filechooser');
    if(insert)await menu('导入','导入文件到画布…');else await key('Control+o');
    await(await event).setFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from(content)});
    await frame();
  };
  const save=async(format)=>{
    const event=p.waitForEvent('download');
    if(!format)await key('Control+s');
    else{
      await key('Control+e');await p.locator('#export-format').selectOption(format);await frame();
      if(format==='svg')await p.locator('.x-graph-toggle').check();
      await p.locator('.dialog .dfoot .primary').click();
    }
    const dl=await event;
    await p.waitForFunction(()=>a.tabs.available()&&!a.ui.modal&&!a.ui.editLocked&&!a.tabs.active.pendingFileSave);
    return fs.readFileSync(await dl.path());
  };
  const samples=await p.evaluate(async()=>{
    const N=await import('./js/native-file.js'),X=await import('./js/exporter.js');
    const {recoveryStore:rs}=await import('./js/recovery.js');
    if(be.desktop||rs.onDisk)throw Error('A temporary web context is required');
    const reader=t=>D.fromJSON(N.parseDrawingText(t));
    const widths=(d,s=X.exportScope({doc:d},false))=>[...X.sceneFor(d,s).bondGeom.values()]
      .map(g=>g.items.find(i=>i.t==='line')?.w??null);
    const notices=[];const toast=a.ui.toast.bind(a.ui);
    a.ui.toast=(text,...args)=>{notices.push(String(text));return toast(text,...args);};
    window.testFiles={rs,N,X,reader,widths,notices};
    const d=new D(),one=d.addAtom(0,0),two=d.addAtom(14,0,{el:'F'});
    const b=d.addBond(one.id,two.id);
    b.sid=d.ensureStyle({...d.style,id:'stroke',lineWidth:1.143});
    d.styles.stroke.id='Imported Style';
    const valid=N.nativeText(d,D.fromJSON);
    const raw=JSON.parse(valid);raw.styles.stroke.lineWidth=-5;
    Object.assign(one,{label:'[C,N]',cdElements:'6 7',charge:1});d.touch();
    const charged=N.nativeText(d,D.fromJSON);
    const damaged=JSON.parse(charged);damaged.drawing.bonds[0].sid='missing';
    return {valid,charged,badRef:JSON.stringify(damaged),badWidth:JSON.stringify(raw)};
  });
  const widths=()=>p.evaluate(()=>testFiles.widths(a.doc));
  await load('custom.chemdoc',samples.valid,true);
  await p.waitForFunction(()=>a.doc.bonds.size===1);
  assert.deepEqual(await widths(),[1.143]);
  await key('Control+z');assert.deepEqual(await widths(),[]);
  await key('Control+y');assert.deepEqual(await widths(),[1.143]);
  const copy=await save();await key('Control+w');
  await load('reopen.chemdoc',copy);await p.waitForFunction(()=>a.doc.atoms.size===2);
  assert.deepEqual(await widths(),[1.143]);
  await key('Control+a');await key('ArrowRight');
  const backed=await p.evaluate(async()=>{
    const t=testFiles;
    await a.writeAutosave();t.owner=a.tabs.active;t.saved=t.N.nativeText(a.doc,D.fromJSON);
    return (await t.rs.readObserved(t.owner.recCur))===t.saved;
  });
  assert(backed);
  for(const [name,body] of Object.entries({badRef:samples.badRef,badWidth:samples.badWidth,broken:samples.valid.slice(0,-4)})){
    const before=await p.evaluate(()=>testFiles.notices.length);
    await load(name+'.chemdoc',body);
    await p.waitForFunction(n=>testFiles.notices.length>n,before);
    const id='test_'+name;
    let next=await p.evaluate(async({id,body})=>{
      const t=Date.now()-180000;
      await testFiles.rs.put({id,session:id,inst:'synthetic',t,t0:t,beat:t,state:'open',name:id,atoms:2,texts:0,arrows:0,size:body.length,revision:1},body);
      return testFiles.notices.length;
    },{id,body});
    await menu('历史与恢复','恢复未保存的绘图…');
    const restore=p.locator('.rv-row').filter({hasText:id}).locator('.rv-act .primary');
    if(name==='broken'){
      // An announcement in another task can change the observed revision
      // between listing a backup and requesting it. The old row must not
      // be used and neither stored body may be overwritten.
      const revision=await p.evaluate(async({id,body})=>{
        const t=testFiles,old=(await t.rs.list()).find(m=>m.id===id);
        await a.announceRecovery([old]);
        const fresh=(await t.rs.list()).find(m=>m.id===id);
        return [Object.keys(fresh).filter(k=>old[k]!==fresh[k]),fresh.prompted,
          (await t.rs.readObserved(old))===null,(await t.rs.readObserved(fresh))===body];
      },{id,body});
      assert.deepEqual(revision,[['prompted'],true,true,true]);
      await restore.click();
      await p.waitForFunction(()=>testFiles.notices.some(n=>n.startsWith('备份已更改')));
      await restore.waitFor({state:'visible'});
      assert(await p.evaluate(()=>!!a.ui.modal&&!a.tabs.available()&&a.dirty&&
        a.tabs.active===testFiles.owner&&testFiles.N.nativeText(a.doc,D.fromJSON)===testFiles.saved));
      next=await p.evaluate(()=>testFiles.notices.length);
    }
    if(await restore.isDisabled())await key('Escape');
    else{await restore.click();await p.waitForFunction(n=>testFiles.notices.length>n,next);}
    const protectedCopy=await p.evaluate(async({id,body})=>{
      const t=testFiles;await a.recQueue;
      const meta=(await t.rs.list()).find(m=>m.id===id);
      return a.tabs.active===t.owner&&a.dirty&&t.N.nativeText(a.doc,D.fromJSON)===t.saved&&
        (await t.rs.readObserved(t.owner.recCur))===t.saved&&meta.state==='open'&&(await t.rs.readObserved(meta))===body;
    },{id,body});
    assert(protectedCopy,name);
  }
  await save();await key('Control+w');
  console.log('Editor file import, nudge, undo, redo, save, reopen and damaged recovery checks passed.');

  await key('Control+n');
  await load('perspective-after.chemdoc',fs.readFileSync(path.resolve(__dirname,'../examples/perspective-after.chemdoc')));
  await p.waitForFunction(()=>a.doc.atoms.size===8);await frame();
  const cdxml=await save('cdxml');
  await key('Escape');await key('Control+0');
  await p.evaluate(()=>{if(a.editor.tool.kind!=='select')a.editor.setTool(a.selectTool());});
  // The three deliberately damaged files above can leave several messages
  // stacked over the canvas. Hovering pauses them, and clicks on messages
  // correctly stay off the drawing. Let them retire before targeting a bond.
  await p.mouse.move(4,4);
  await p.locator('#toasts .toast.err').first().waitFor({state:'detached',timeout:16000});
  const target=async()=> (await p.waitForFunction(()=>{
    const ed=a.editor,b=a.doc.bonds.get(8),u=a.doc.atoms.get(b.a),v=a.doc.atoms.get(b.b);
    const r=ed.svg.getBoundingClientRect(),mid={x:(u.x+v.x)/2,y:(u.y+v.y)/2},q=ed.toScreen(mid);
    const hit=ed.hitTest(mid),x=r.left+q.x,y=r.top+q.y;
    return hit?.type==='bond'&&hit.id===8&&ed.svg.contains(document.elementFromPoint(x,y))?[x,y]:false;
  },null,{timeout:12000})).jsonValue();
  await p.mouse.click(...await target());await frame();
  assert.deepEqual(await p.evaluate(()=>[...testFiles.X.exportScope(a,true).bonds]),[8]);
  const capture=async()=>{
    await p.evaluate(()=>{
      testFiles.payload=null;
      Object.defineProperty(be,'desktop',{configurable:true,value:true});
      be.copyOle=async value=>{testFiles.payload=value;};
      be.oleStatus=async()=>({Current:true,Registered:true,Supported:true});
      a.ui.oleCopied=async()=>{};
    });
    await key('Control+j');await p.waitForFunction(()=>!!testFiles.payload);
    return p.evaluate(()=>{
      Object.defineProperty(be,'desktop',{configurable:true,value:false});
      const {X,reader,widths,payload}=testFiles,d=reader(payload.doc);
      const f=D.fromJSON(JSON.parse(payload.fragment));
      const emf=X.makeEmf(d,X.exportScope({doc:d},false),{mono:!d.settings.atomColors});
      return {source:widths(a.doc,X.exportScope(a,true)),office:widths(d),clipboard:widths(f),
        identical:emf.length===payload.emf.length&&emf.every((n,i)=>payload.emf[i]===n)};
    });
  };
  const captured=await capture();
  assert.equal(captured.source.length,1);assert(captured.source[0]>1.1);
  assert.deepEqual(captured.source,captured.office);assert.deepEqual(captured.source,captured.clipboard);assert(captured.identical);
  const point=await target();
  await p.keyboard.down('Control');
  try{
    await p.mouse.move(...point);await p.mouse.down();
    assert.deepEqual(await p.evaluate(()=>[a.editor.drag?.kind,a.editor.drag?.copy,a.editor.drag?.hit?.id]),['moveSel',true,8]);
    await p.mouse.move(point[0]+110,point[1]+75,{steps:9});
    assert(await p.evaluate(()=>a.doc.bonds.size===9&&!!a.history.pending));
    await p.mouse.up();
  }finally{await p.keyboard.up('Control');}
  await frame();
  for(const action of ['drag','undo','redo']){
    if(action!=='drag')await key(action==='undo'?'Control+z':'Control+y');
    const w=await widths();assert.equal(w.length,action==='undo'?8:9,action);
    if(action!=='undo')assert.equal(w.at(-1),captured.source[0]);
    assert.equal(await p.evaluate(()=>[...a.doc.atoms.values()].filter(x=>x.tilt).length),8);
  }
  await key('Control+z');await key('Control+n');
  await load('paper.cdxml',cdxml);await p.waitForFunction(()=>a.doc.atoms.size===8);
  const paper=await widths(),svg=await save('svg');
  assert(new Set(paper.filter(Boolean)).size>=6);
  await key('Control+n');await menu('导入','从图片提取结构…');
  await p.locator('.ink-pane input[type=file]').setInputFiles({name:'paper.svg',mimeType:'image/svg+xml',buffer:svg});
  await p.locator('.dialog .primary').click();await p.waitForFunction(()=>a.doc.atoms.size===8);
  assert.deepEqual(await widths(),paper);
  console.log('Mouse selection, Ctrl+J memory handoff, Ctrl-drag, undo/redo and CDXML to embedded SVG to editable structure passed.');

  await key('Control+n');await load('charged.chemdoc',samples.charged);await p.waitForFunction(()=>a.doc.atoms.size===2);
  assert((await capture()).identical);
  await p.evaluate(()=>{
    const t=testFiles;t.updates=[];
    be.embedSync=be.embedAdvance=be.embedReady=()=>{};
    be.embedUpdate=async(json,emf,session,seq)=>t.updates.push({json,emf,session,seq});
    a.startEmbedded({Doc:t.payload.doc,HostApp:'memory',Session:'local'});
  });await frame();
  for(const [action,x] of [['initial',0],['edit',1],['undo',0],['redo',1],['broken',null]]){
    if(action==='edit'){await key('Control+a');await key('ArrowRight');}
    if(action==='undo')await key('Control+z');
    if(action==='redo')await key('Control+y');
    if(action==='broken')await p.evaluate(Doc=>a.startEmbedded({Doc,HostApp:'memory',Session:'invalid'}),samples.badRef);
    const prior=await p.evaluate(()=>testFiles.updates.length);
    await key('Control+s');
    const state=await p.evaluate(async prior=>{
      await a.embedOp;
      const t=testFiles;
      if(t.updates.length===prior)return a.embed.broken?null:'missing';
      const row=t.updates.at(-1),d=t.reader(row.json),atom=[...d.atoms.values()][0];
      return [atom.x,atom.charge,atom.cdElements,t.widths(d),JSON.parse(row.json).requires.includes('chargedElementList'),a.dirty];
    },prior);
    assert.deepEqual(state,x===null?null:[x,1,'6 7',[1.143],true,false],action);
  }
  console.log('Office editor in-memory updates, charged query, undo, redo and blocked damaged writeback passed. Native host not used.');
});
