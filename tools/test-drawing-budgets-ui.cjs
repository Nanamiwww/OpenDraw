// Offline application paths. No network, native file, Office or clipboard calls.
const assert=require('node:assert/strict');
const browser=require('./browser-local.cjs');
browser(async({p,frame})=>{
  await p.evaluate(async()=>{
    const {trackRecords,staleRecords}=await import('./js/identity.js');
    const {nativeText,parseDrawingText}=await import('./js/native-file.js');
    const {listSnapshots}=await import('./js/document-history.js');
    const tell=a.ui.toast.bind(a.ui);
    window.probe={
      saves:[],copies:[],backups:[],events:[],listSnapshots,
      make(n,manual=false){
        const d=new D(),x=d.addAtom(0,0),y=d.addAtom(15,0);
        d.addBond(x.id,y.id);
        const props=Array.from({length:n},(_,i)=>['S'+i,'1']);
        const r=d.addRecord('Compound',[...props,['FORMULA','C2H6']]);
        x.rec=y.rec=r.id;trackRecords(d);
        if(manual)r.props.unshift(['PUBCHEM_COMPOUND_CID','user']);
        y.el='O';d.touch();
        a.replaceDoc(d);a.setDirty(false);
        a.editor.sel.atoms.add(x.id);a.editor.selectionChanged();
        this.events.length=0;
      },
      state(){
        const h=a.history;
        return JSON.stringify([a.doc.toJSON(),a.doc.version,a.doc.chemVersion,a.editSeq,a.dirty,
          h.position(),h.savedMark,h.serial,h.clickCheckpoint(),!!h.pending,
          Object.entries(a.editor.sel).map(([k,s])=>[k,[...s]])]);
      },
      stale:()=>staleRecords(a.doc,[1]).length,
      read:json=>D.fromJSON(parseDrawingText(json)).records.get(1).props,
      text:()=>nativeText(a.doc,D.fromJSON),
      comparable:()=>JSON.stringify(a.doc.toJSON(),(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
        Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v),
      answer:(name=true)=>JSON.stringify({PropertyTable:{Properties:[{CID:887,...(name?{IUPACName:'methanol'}:{})}]}})
    };
    a.ui.toast=(msg,kind,...args)=>{probe.events.push({msg,kind});return tell(msg,kind,...args);};
    a.putCopy=async(meta,json)=>{probe.backups.push(json);return meta;};
    a.pruneRecovery=async()=>[];
    a.queueFileSave=async payload=>{probe.saves.push(payload);return '';};
    be.copy=async payload=>{probe.copies.push(payload);return null;};
    be.fetchText=async()=>probe.answer();
  });
  // Each lookup starts with one tracked, stale formula. A successful lookup
  // replaces it with one or two fields. Check both sides of the actual cap.
  for(const [n,name] of [[497,true],[498,true],[499,false]]){
    const result=await p.evaluate(async([n,name])=>{
      probe.make(n);be.fetchText=async()=>probe.answer(name);
      const old=probe.comparable(),before=probe.stale();
      await a.requeryRecord(1);
      const saved=probe.comparable(),props=probe.read(probe.text());
      const ok=probe.events.some(e=>e.kind==='ok'),stale=probe.stale();
      a.history.undo();const undo=probe.comparable()===old;
      a.history.redo();
      return [before,props.length,props[n],ok,stale,undo,probe.comparable()===saved];
    },[n,name]);
    assert.deepEqual(result,[1,n+(name?2:1),['PUBCHEM_COMPOUND_CID','887'],true,0,true,true]);
  }
  assert.deepEqual(await p.evaluate(async()=>{
    probe.make(497,true);be.fetchText=async()=>probe.answer();
    await a.requeryRecord(1);
    const r=probe.read(probe.text());
    return [r.length,r[0],r.at(-2),r.at(-1)];
  }),[500,['PUBCHEM_COMPOUND_CID','user'],['PUBCHEM_COMPOUND_CID','887'],['PUBCHEM_IUPAC_NAME','methanol']]);
  for(const limit of ['fields','entities','bytes']){
    const out=await p.evaluate(async limit=>{
      probe.make(limit==='fields'?499:8);
      a.history.run(()=>a.doc.addAtom(60,15));a.history.undo();
      a.editor.sel.atoms.add(1);a.editor.selectionChanged();
      const old=probe.state(),record=a.doc.records.get(1);
      if(limit==='entities')a.history.limits={entities:13}; // 2 atoms, 1 bond, 1 record, 9 fields
      if(limit==='bytes')a.history.limits={bytes:new TextEncoder().encode(probe.text()).length};
      probe.events.length=0;await a.requeryRecord(1);
      delete a.history.limits;
      const unchanged=old===probe.state(),same=record===a.doc.records.get(1),stale=probe.stale();
      const errors=probe.events.filter(e=>e.kind==='err').length,ok=probe.events.some(e=>e.kind==='ok');
      a.history.redo();const redo=a.doc.atoms.size;a.history.undo();
      return [unchanged,same,stale,errors,ok,redo,probe.read(probe.text()).length];
    },limit);
    assert.deepEqual(out,[true,true,1,1,false,3,limit==='fields'?500:9],limit);
  }
  assert(await p.evaluate(async()=>{
    probe.make(8);
    let send;be.fetchText=()=>new Promise(resolve=>{send=resolve;});
    const task=a.requeryRecord(1);
    a.history.run(()=>a.doc.addAtom(100,0));
    const after=probe.state();send(probe.answer());await task;
    return after===probe.state()&&probe.stale()===1;
  }));
  assert(await p.evaluate(async()=>{
    probe.make(499);const old=probe.state();
    be.fetchText=async()=>JSON.stringify({PropertyTable:{Properties:[]}});
    await a.requeryRecord(1);
    return probe.state()===old&&probe.stale()===1&&probe.events.some(e=>e.kind==='info');
  }));
  // The merge preview refers to specific records and an exact loss count.
  // A lookup started before that dialog can finish while it is still open.
  for(const action of ['cancel','merge','late','changed']){
    const delayed=action==='late'||action==='changed';
    await p.evaluate(action=>{
      probe.make(250);
      const d=a.doc,x=d.addAtom(100,0);
      x.rec=d.addRecord('Compound',Array.from({length:250},(_,i)=>['B'+i,String(i)])).id;
      a.editor.clearSelection();probe.old=probe.comparable();
      if(action==='late'||action==='changed'){
        be.fetchText=()=>new Promise(resolve=>{probe.finish=resolve;});
      }
    },action);
    await p.keyboard.press('Control+a');await frame();
    if(delayed)await p.getByRole('button',{name:'重新查询',exact:true}).click();
    await p.locator('#ins-tab-data').click();
    await p.getByRole('button',{name:'合并记录…',exact:true}).click();
    const approve=p.getByRole('button',{name:'仍然合并',exact:true});
    await approve.waitFor();
    assert.match(await p.locator('.mergedlg').innerText(),/501.*500.*1 个不会保留/);
    if(delayed){
      await p.evaluate(name=>{probe.finish(probe.answer(name));},action==='late');
      await browser.until(p,()=>a.doc.records.get(1).props.some(([k])=>k==='PUBCHEM_COMPOUND_CID'));
      assert.equal(await p.evaluate(()=>a.doc.records.get(1).props.length),action==='late'?252:251);
      await p.evaluate(()=>{probe.changed=probe.comparable();});
    }
    if(action==='cancel')await p.keyboard.press('Escape');else await approve.click();
    await frame();
    if(delayed){
      assert(await p.evaluate(()=>probe.changed===probe.comparable()&&a.doc.usedRecords().length===2&&
        probe.events.some(e=>e.kind==='err'&&/重新选择后归组/.test(e.msg))),'stale merge preview');
      await p.getByRole('button',{name:'合并记录…',exact:true}).click();
      assert.match(await p.locator('.mergedlg').innerText(),action==='late'?/502.*500.*2 个不会保留/:/501.*500.*1 个不会保留/);
      await approve.click();await frame();
      assert(await p.evaluate(()=>{
        if(probe.read(probe.text()).length!==500)return false;
        const merged=probe.comparable();a.history.undo();
        if(probe.comparable()!==probe.changed)return false;
        a.history.redo();return merged===probe.comparable();
      }));
    }
    if(action==='cancel')assert(await p.evaluate(()=>probe.old===probe.comparable()&&!a.history.canUndo()));
    if(action==='merge')assert(await p.evaluate(()=>{
      if(probe.read(probe.text()).length!==500)return false;
      const merged=probe.comparable();a.history.undo();
      if(probe.comparable()!==probe.old)return false;
      a.history.redo();return merged===probe.comparable();
    }));
  }
  // The optional RDKit cache is filled without an undo step. Stop the
  // background write before it can consume space reserved for the drawing.
  await p.evaluate(async()=>{
    const {trackRecords}=await import('./js/identity.js');
    const {nativeText}=await import('./js/native-file.js');
    probe.withFormula=()=>{
      const d=new D(),x=d.addAtom(0,0);
      x.rec=d.addRecord('Methane',[['FORMULA','CH4']]).id;
      return d;
    };
    probe.size=d=>new TextEncoder().encode(nativeText(d)).length;
    const d=probe.withFormula();trackRecords(d);
    const allow=a.allowIdentity.bind(a);
    probe.cache=[];
    a.allowIdentity=(doc,n)=>{
      const ok=allow(doc,n);if(doc===d)probe.cache.push(ok);return ok;
    };
    a.history.limits={bytes:probe.size(d)};
    a.replaceDoc(d);a.setDirty(false);
  });
  await browser.until(p,()=>probe.cache.length>0);
  assert.deepEqual(await p.evaluate(()=>{
    const first=probe.cache[0],entry=()=>a.doc.records.get(1).src;
    const blocked=!entry().smi&&!entry().rd;
    delete a.history.limits;a.backfillIdentity();
    return [first,blocked,a.history.canUndo(),a.dirty];
  }),[false,true,false,false]);
  await browser.until(p,()=>probe.cache.includes(true));
  assert(await p.evaluate(()=>!!a.doc.records.get(1).src.smi));
  assert.deepEqual(await p.evaluate(()=>{
    const d=probe.withFormula();a.history.limits={bytes:probe.size(d)};probe.events.length=0;
    a.replaceDoc(d);a.setDirty(false);
    const error=probe.events.some(e=>e.kind==='err'&&/追踪信息/.test(e.msg));
    const edited=a.history.run(()=>{a.doc.records.get(1).props=[];delete a.doc.records.get(1).src;a.doc.touch();});
    const fits=!a.identityBudget(a.doc).error;
    a.history.undo();const old=a.doc.records.get(1).props[0];
    a.history.redo();const usable=!a.identityBudget(a.doc).error;
    delete a.history.limits;
    return [error,edited,fits,old,usable];
  }),[true,true,true,['FORMULA','CH4'],true]);
  // A pending drag must back up its original snapshot. Force a bad model
  // outside History to exercise the secondary barriers independently.
  assert.deepEqual(await p.evaluate(async()=>{
    const d=new D(),x=d.addAtom(0,0);
    x.rec=d.addRecord('check',Array.from({length:500},()=>['field','原文'])).id;
    a.replaceDoc(d);a.setDirty(true);a.editor.selectAll();
    a.history.begin();a.doc.records.get(1).props.push(['over','500']);a.doc.touch();
    const success=await a.writeAutosave(),old=probe.backups.at(-1),meta=a.recCur;
    a.history.cancel(true,true);
    const count=probe.backups.length;
    a.doc.records.get(1).props.push(['over','500']);a.doc.touch();
    const before=probe.state(),writes=probe.saves.length;
    const write=await a.writeDoc(''),copy=await a.saveCopyAs(),backup=await a.writeAutosave();
    const clipboard=await a.copy(),cut=await a.copy(true),embed=a.embedPayload();
    return [success,probe.read(old).length,!!write,!!copy,!!backup,!!clipboard,!!cut,!!embed,
      a.recCur===meta,probe.backups.length===count,probe.saves.length===writes,
      !probe.copies.length,probe.state()===before];
  }),[true,500,false,false,false,false,false,false,true,true,true,true,true]);
  await p.evaluate(()=>a.ui.menuActions().find(x=>x.label==='本机历史记录…').run());
  await frame();await p.locator('.history-pane .scheme-edit button').click();
  await p.locator('.history-pane .warntext').first().waitFor({state:'visible'});
  assert.equal(await p.evaluate(async()=>(await probe.listSnapshots()).length),0);
  await p.keyboard.press('Escape');await frame();
  // The exact original input is approved. Cancel, editing while the dialog
  // is open, and a later change to the caller's file object are distinct.
  await p.evaluate(()=>{
    const d=new D();d.addAtom(0,0);a.replaceDoc(d);a.setDirty(false);
    const mol=io.docToMolfile(d).molblock.replace(/^[^\n]*/,'Synthetic').trimEnd();
    probe.sdf=mol+'\n'+Array.from({length:501},(_,i)=>'>  <Repeated>\n'+i+'\n\n').join('')+'$$$$\n';
    be.paste=async()=>({text:probe.sdf});
    probe.start=kind=>{
      const file={Name:'Synthetic.sdf',Text:probe.sdf};
      probe.before=probe.state();
      probe.decision=kind==='paste'?a.paste():kind==='open'?a.loadFileData(file):a.importFileData(file);
      file.Text='changed';
    };
  });
  const approve=p.getByRole('button',{name:'按上述限制导入',exact:true});
  for(const choice of ['cancel','changed','insert','paste','open']){
    await p.evaluate(kind=>{probe.start(kind);},choice);
    await approve.waitFor();
    assert.match(await p.locator('.dialog').innerText(),/省略 1 个字段.*0 个字段.*500/);
    assert(await p.evaluate(()=>probe.before===probe.state()));
    if(choice==='changed')await p.evaluate(()=>{a.history.run(()=>a.doc.addAtom(55,10));probe.before=probe.state();});
    if(choice==='cancel')await p.keyboard.press('Escape');else await approve.click();
    await p.evaluate(()=>probe.decision);await frame();
    if(choice==='cancel'||choice==='changed')assert(await p.evaluate(()=>probe.before===probe.state()));
    else{
      assert.deepEqual(await p.evaluate(()=>{
        const rows=probe.read(probe.text());return [rows.length,rows[0],rows.at(-1)];
      }),[500,['Repeated','0'],['Repeated','499']]);
      if(choice!=='open')assert(await p.evaluate(()=>{
        const next=probe.comparable();a.history.undo();
        if(a.doc.records.size)return false;
        a.history.redo();const same=next===probe.comparable();a.history.undo();return same;
      }));
    }
  }
  assert.deepEqual(await p.evaluate(async()=>{
    const d=new D();
    for(let i=0;i<241;i++)d.addAtom(30*(i%20),30*Math.floor(i/20));
    a.replaceDoc(d);a.setDirty(false);probe.events.length=0;probe.saves.length=0;
    await a.exportAs('svg',{selection:false,editableImage:true});
    const warned=probe.events.some(e=>e.kind==='err'&&/缩小选区/.test(e.msg));
    const blocked=!probe.saves.length;
    await a.exportAs('svg',{selection:false});
    return [warned,blocked,probe.saves.length];
  }),[true,true,1]);
  console.log('Drawing budget UI passed: lookup field/aggregate/byte boundaries, stale response, undo/redo, recovery, save, cut/copy, Office data, history, SDF decisions and editable SVG preflight.');
},{secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
