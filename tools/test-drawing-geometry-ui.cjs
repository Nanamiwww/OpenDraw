// Exercise the actual editor. Every clipboard, file and recovery destination
// below is an in-memory receiver in a disposable local browser context.
const assert=require('node:assert/strict');
const browser=require('./browser-local.cjs');
browser(async({p,frame})=>{
  await p.evaluate(async()=>{
    const native=await import('./js/native-file.js');
    const office=await import('./js/office-copy.js');
    const {scaleSelection,finishObject}=await import('./js/graphic-tools.js');
    const reload=s=>D.fromJSON(native.parseDrawingText(s));
    const all=d=>Object.fromEntries(['atoms','texts','arrows','graphics'].map(k=>[k,[...d[k].keys()]]));
    window.probe={
      events:[],saves:[],copies:[],backups:[],native,office,reload,scaleSelection,finishObject,all,
      open(d){
        const s=native.nativeText(d,D.fromJSON);
        a.replaceDoc(reload(s));a.setDirty(false);
        this.reset();a.editor.fit();a.editor.svg.focus();
        return new TextEncoder().encode(s).length;
      },
      pair(x,y,protectedFile){
        const d=new D(),c=d.addAtom(x-14*(Math.sign(x)||1),y,
          protectedFile?{el:'S',hc:1,valenceH:1}:{}),o=d.addAtom(x,y,{el:'O'});
        d.addBond(c.id,o.id);
        return this.open(d);
      },
      reset(){for(const v of [this.events,this.saves,this.copies,this.backups])v.length=0;},
      state(){
        const h=a.history;
        return [JSON.parse(h.snapshot()),a.doc.version,a.doc.chemVersion,a.editSeq,a.dirty,
          h.position(),h.savedMark,h.serial,h.clickCheckpoint(),!!h.pending,
          Object.entries(a.editor.sel).map(([k,s])=>[k,[...s]])];
      },
      counts(d){return [d.atoms.size,d.bonds.size,d.atoms.get(2)?.x,d.atoms.get(2)?.y,d.texts.size];},
      async persist(){
        await a.writeDoc('');await a.writeAutosave();
        const d=a.doc,frag=d.extract(all(d)),transfer=office.officeData(d,frag,{});
        return [this.saves.at(-1),this.backups.at(-1),office.officeWriteText(d),
          transfer.doc,transfer.fragment,native.clipboardText(frag,D.fromJSON,true)].map(s=>{
          const v=s&&D.fromJSON(JSON.parse(s));
          return v?this.counts(v):null;
        });
      }
    };
    a.ui.toast=(msg,kind)=>probe.events.push([kind,msg]);
    a.queueFileSave=async payload=>{probe.saves.push(payload.data);return '';};
    a.putCopy=async(meta,json)=>{probe.backups.push(json);return meta;};
    a.pruneRecovery=async()=>[];
    be.copy=async payload=>{probe.copies.push(payload);return null;};
  });
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const state=()=>p.evaluate(()=>probe.state());
  const rejected=async run=>{
    await p.evaluate(()=>probe.reset());
    const before=await state();
    await run();await frame();
    assert.deepEqual(await state(),before,'rejected edit changed geometry, selection, history or dirty state');
    const events=await p.evaluate(()=>probe.events);
    assert.equal(events.length,1);
    assert.equal(events[0][0],'err');
    assert.match(events[0][1],/位置或尺寸/);
  };
  // The original two-atom, one-bond input. No change means no new recovery
  // entry for a clean file. A valid step just inside the edge remains editable.
  for(const [x,key,bytes] of [[9999999,'ArrowRight',757],[-9999999,'ArrowLeft',759]]){
    assert.equal(await p.evaluate(x=>probe.pair(x,0,false),x),bytes);
    await press('Control+a');
    await rejected(()=>press(key));
    assert.deepEqual(await p.evaluate(async()=>{
      await a.writeDoc('');await a.writeAutosave();a.history.undo();a.history.redo();
      return [probe.counts(probe.reload(probe.saves[0])),probe.counts(a.doc),probe.backups.length,a.dirty];
    }),[[2,1,x,0,0],[2,1,x,0,0],0,false]);
  }
  // Save and recover a dirty document that already has both undo and redo.
  for(const protectedFile of [false,true])for(const [x,y,key] of [
    [9999998,0,'ArrowRight'],[-9999998,0,'ArrowLeft'],[25,9999998,'ArrowDown'],[25,-9999998,'ArrowUp']
  ]){
    await p.evaluate(([x,y,v])=>probe.pair(x,y,v),[x,y,protectedFile]);
    await press('Control+a');await press(key);
    const next=[2,1,y?x:x+Math.sign(x),y+Math.sign(y),0];
    assert.deepEqual(await p.evaluate(()=>probe.counts(a.doc)),next);
    await p.evaluate(()=>{
      const o=a.doc.atoms.get(2);
      if(!a.history.run(()=>a.doc.addText(o.x-20*Math.sign(o.x),o.y,'redo')))throw Error('redo setup');
      a.history.undo();a.editor.svg.focus();
    });
    await press('Control+a');
    assert(await p.evaluate(()=>a.dirty&&a.history.canUndo()&&a.history.canRedo()));
    await rejected(()=>press(key));
    const copies=await p.evaluate(()=>probe.persist());
    for(const copy of copies)assert.deepEqual(copy,next);
    assert.equal(await p.evaluate(()=>JSON.parse(probe.backups[0]).format==='OpenDraw.Document'),protectedFile);
    assert.deepEqual(await p.evaluate(()=>{
      const {counts}=probe;
      a.history.redo();const text=a.doc.texts.size;
      a.history.undo();a.history.undo();const start=counts(a.doc);
      a.history.redo();return [text,start,counts(a.doc)];
    }),[1,[2,1,x,y,0],next]);
  }
  for(const type of ['text','arrow','rect','line','path','symbol']){
    await p.evaluate(type=>{
      const d=new D(),x=9999999;
      if(type==='text')d.addText(x,0,'Text');
      else if(type==='arrow')d.addArrow(x-20,0,x,0);
      else if(type==='line')d.addGraphic(type,{x1:x,y1:0,x2:x-20,y2:0});
      else if(type==='path')d.addGraphic(type,{pts:[x-8,0,x,3,x-2,3,x-1,0]});
      else if(type==='rect')d.addGraphic(type,{x,y:0,w:10,h:20});
      else d.addGraphic(type,{x,y:0,size:9,type:'ddagger'});
      probe.open(d);
    },type);
    await press('Control+a');
    await rejected(()=>press('ArrowRight'));
  }
  // Actual editor transforms and a placed duplicate. The destination,
  // including selected IDs, must survive even if ID allocation has begun.
  await p.evaluate(()=>probe.pair(9999999,0,false));
  await press('Control+a');
  await rejected(()=>p.evaluate(()=>probe.scaleSelection(a.editor,2)));
  await rejected(()=>p.evaluate(()=>{
    const f=a.doc.extract(probe.all(a.doc));
    a.history.run(()=>a.pasteFragment(f,null,{x:100,y:0}));
  }));
  await p.evaluate(()=>probe.pair(25,-9999999,false));
  await press('Control+a');
  await rejected(()=>p.evaluate(()=>a.editor.rotateSelection(90)));
  // A new line that extends beyond the paper must not be reported as an
  // exhausted object count. A tall, zero-width drag retains its minimum width.
  await p.evaluate(()=>a.editor.setTool({kind:'shape',variant:'line'}));
  await rejected(()=>p.evaluate(()=>probe.finishObject(a.editor,
    {kind:'object',moved:true,start:{x:25,y:-9999999}},{x:25,y:-10000020})));
  await p.evaluate(()=>a.editor.setTool({kind:'shape',variant:'rect'}));
  await rejected(()=>p.evaluate(()=>probe.finishObject(a.editor,
    {kind:'object',moved:true,start:{x:25,y:0}},{x:100026,y:10})));
  assert.deepEqual(await p.evaluate(()=>{
    probe.finishObject(a.editor,{kind:'object',moved:true,start:{x:12,y:1}},{x:12,y:14});
    const {w,h}=a.doc.graphics.values().next().value;
    a.history.undo();a.editor.setTool(a.selectTool());
    return [w,h,a.doc.graphics.size];
  }),[.5,13,0]);
  // During a live drag autosave must take the last committed geometry, even
  // when the transient preview is out of range. The chosen move can return.
  assert.deepEqual(await p.evaluate(async()=>{
    probe.reset();
    a.history.run(()=>a.doc.addText(-4,-9999999,'saved'));
    a.history.begin();
    const x=a.doc.atoms.get(2);
    x.y=-1e7;a.doc.touchGeometry();
    await a.writeAutosave();
    const copy=probe.counts(probe.reload(probe.backups.at(-1)));
    x.y=-9999998;a.doc.touchGeometry();
    return [copy,a.history.commit(),probe.counts(a.doc)];
  }),[[2,1,25,-9999999,1],true,[2,1,25,-9999998,1]]);
  // A faulty caller outside History must not replace a saved file, recovery
  // row or clipboard. A refused cut cannot remove the original selection.
  await p.evaluate(()=>probe.pair(9999999,0,false));
  await press('Control+a');
  assert.deepEqual(await p.evaluate(async()=>{
    probe.reset();a.doc.atoms.get(2).x++;a.doc.touchGeometry();a.setDirty(true);
    const ok=await a.writeDoc(''),copy=await a.saveCopyAs(),backup=await a.writeAutosave();
    const clip=await a.copy(),cut=await a.copy(true),office=a.embedPayload();
    return [!!ok,!!copy,!!backup,!!clip,!!cut,!!office,probe.saves.length,probe.backups.length,
      probe.copies.length,a.doc.atoms.size,a.doc.bonds.size,a.editor.sel.atoms.size,a.dirty];
  }),[false,false,false,false,false,false,0,0,0,2,1,2,true]);
  console.log('Drawing geometry UI passed: clean and dirty edge moves, six round trips, undo/redo, graphics, scaling, rotation, paste and live recovery.');
},{secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
