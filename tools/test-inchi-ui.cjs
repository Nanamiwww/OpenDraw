const assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
probe(async ({p,frame,context})=>{
  const water='InChI=1S/H2O/h1H2', ethanol='InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3';
  const key='LFQSCWFLJHTTHZ-UHFFFAOYSA-N';
  const ids=await p.evaluate(async()=>{
    const r=await import('./js/rdkit.js');
    return ['F[C@H](Cl)Br','C/C=C\\C','[13CH3]O'].map(s=>r.inchiInfo(r.smilesToMolblock(s)).inchi);
  });
  const atoms=()=>p.evaluate(()=>a.doc.atoms.size);
  const identity=()=>p.evaluate(()=>io.identifiers(a.doc).inchi);
  const undo=async()=>{await p.evaluate(()=>a.history.undo());await frame()};
  const outside=[];
  context.on('request',r=>{if(!r.url().startsWith('http://opendraw.test/')&&!r.url().startsWith('data:'))outside.push(r.url())});
  assert.equal(await p.evaluate(()=>a.fileFilters('open').filter(f=>f.Pattern.includes('*.inchi')).length),2);
  await p.keyboard.press('Control+i');
  const ta=p.locator('.dialog textarea'),submit=p.locator('.dialog .primary');
  for(const [bad,why] of [[key,/InChIKey/],[ethanol+'\n\nInChI=1S/invalid',/第 3 行/],
      [ethanol+'\nCCO',/第 2 行/],['InChI=1/C2H6O',/标准 InChI/],[(water+'\n').repeat(65),/64/]]){
    await ta.fill(bad);await submit.click();await p.waitForFunction(()=>!a.ui.modal?.busy);
    assert.match(await p.locator('.dialog .err').innerText(),why);
    assert.equal(await atoms(),0);
    assert(!await p.evaluate(()=>!!a.history.pending));
  }
  // Simulate a worker returning a valid but different key in the second
  // record, a missing key or a truncated batch. Commit none of the batch.
  const history=()=>p.evaluate(()=>[a.history.position(),a.history.undoStack.length,a.history.redoStack.length,!!a.history.pending]);
  const before=await history();
  const first={smiles:'O',key:'XLYOFNOQVPJJNP-UHFFFAOYSA-N'};
  for(const [result,why] of [[[first,{smiles:'CCO',key:first.key}],/第 3 行/],
      [[first,{smiles:'CCO'}],/第 3 行/],[[first],/第 1 行/]]){
    await p.evaluate(result=>{
      window.OD_worker=window.Worker;
      window.Worker=class {
        postMessage(){queueMicrotask(()=>this.onmessage({data:{result}}))}
        terminate(){}
      };
    },result);
    try{
      await ta.fill(water+'\n# sample\n'+ethanol);await submit.click();
      await p.waitForFunction(()=>!a.ui.modal?.busy);
      assert.match(await p.locator('.dialog .err').innerText(),why);
      assert.equal(await atoms(),0);assert.deepEqual(await history(),before);
    }finally{await p.evaluate(()=>{window.Worker=window.OD_worker;delete window.OD_worker})}
  }
  await ta.fill(ids[0]);await submit.click();await ta.waitFor({state:'hidden'});
  assert.equal(await identity(),ids[0]);await undo();assert.equal(await atoms(),0);
  for(const text of [ids[1],ids[2],ethanol]){
    await p.evaluate(async text=>{be.paste=async()=>({text});await a.paste()},text);
    assert.equal(await identity(),text);await undo();assert.equal(await atoms(),0);
  }
  await p.evaluate(async Text=>{be.openFile=async()=>({Name:'batch.inchi',Text});await a.importFile()},'\uFEFF'+ethanol+'\r\n# line\r\n'+water);
  assert.equal(await atoms(),4);await undo();assert.equal(await atoms(),0);
  await p.evaluate(async Text=>await a.openFileBatch([{Name:'ethanol.txt',Text}]),ethanol);
  assert.equal(await identity(),ethanol);
  await p.evaluate(text=>{
    const dt=new DataTransfer();dt.items.add(new File([text],'water.InChI',{type:'text/plain'}));
    document.querySelector('#canvasWrap').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
  },water);
  await p.waitForFunction(()=>a.doc.atoms.size===1&&a.fileName==='water');
  assert.equal(await identity(),water);
  // The document can change while a worker runs. Its old import must then expire.
  await p.evaluate(async text=>{
    be.paste=async()=>({text});
    const NativeWorker=window.Worker;
    let start;
    const started=new Promise(resolve=>{start=resolve});
    window.Worker=class extends NativeWorker {postMessage(...args){super.postMessage(...args);start()}};
    try {
      const paste=a.paste();await started;
      a.history.run(()=>a.insertChemText(a.doc,'C',{x:50,y:50}));await paste;
    } finally {window.Worker=NativeWorker}
  },ethanol);
  assert.equal(await atoms(),2);await undo();assert.equal(await identity(),water);
  assert.deepEqual(outside,[]);
  console.log('Standard InChI in dialog, paste, batch insert, file open and drop. Independent undo, stale reads, line errors and offline loading passed.');
}).catch(e=>{console.error(e);process.exitCode=1});
