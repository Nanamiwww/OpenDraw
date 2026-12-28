// Native clipboard permissions are never requested. A synthetic page-only
// peer can reject writes while returning unrelated, chemically valid text.
const assert=require('node:assert/strict');
const probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const key=async k=>{await p.keyboard.press(k);await frame();};
  await p.evaluate(()=>{
    const t=window.clipTest;
    if(be.desktop||navigator.clipboard!==t.api||!window.ClipboardItem)throw Error('Expected an isolated browser clipboard');
    const d=new D(),u=d.addAtom(0,0),v=d.addAtom(16,0,{el:'O',iso:18});
    d.addBond(u.id,v.id,{order:2});a.replaceDoc(d);a.setDirty(false);a.editor.fit();
    t.graph=()=>({atoms:[...a.doc.atoms.values()].map(v=>[v.el,v.iso]),orders:[...a.doc.bonds.values()].map(b=>b.order)});
    const paste=a.paste.bind(a),copy=a.copy.bind(a);
    a.paste=async()=>{try{return await paste();}finally{t.pastes++;}};
    a.copy=async cut=>{try{return t.ok=await copy(cut);}finally{t.copies++;}};
    const notify=a.ui.toast.bind(a.ui);
    a.ui.toast=(msg,...args)=>{t.messages.push(msg);return notify(msg,...args);};
  });
  const graph=()=>p.evaluate(()=>clipTest.graph());
  const original=await graph();
  const write=async(cut=false)=>{
    const start=await p.evaluate(()=>clipTest.copies);
    await key(cut?'Control+x':'Control+c');
    await p.waitForFunction(n=>clipTest.copies>n,start);
    return p.evaluate(()=>clipTest.ok);
  };
  const paste=async()=>{
    const start=await p.evaluate(()=>clipTest.pastes);
    await key('Control+v');await p.waitForFunction(n=>clipTest.pastes>n,start);
    return graph();
  };
  const blank=async()=>{await key('Control+n');await p.waitForFunction(()=>a.doc.isEmpty());};
  const originalPage=async()=>{await p.evaluate(()=>a.tabs.activate(a.tabs.items[0]));await frame();};
  await key('Control+a');assert(await write());
  assert(await p.evaluate(()=>clipTest.messages.some(msg=>msg.includes('已复制到当前页面'))));
  await blank();assert.deepEqual(await paste(),original);
  assert.deepEqual((await paste()).orders,[2,2]);await key('Control+z');
  assert.equal(await p.evaluate(()=>clipTest.reads),0);
  // A denied cut must leave both the selection and the successful local copy.
  await key('Control+a');
  const mark=await p.evaluate(()=>a.history.position());
  assert.equal(await write(true),false);
  assert.deepEqual(await graph(),original);
  assert.deepEqual(await p.evaluate(()=>[a.history.position(),a.editor.selectedAtomIds().size]),[mark,2]);
  await blank();assert.deepEqual(await paste(),original);
  console.log('Local structure beats stale readable CCN. Repeated paste, undo, cross-tab paste and refused cut passed.');
  const inputEvent=async(type,selected,text)=>{
    await key('Control+i');
    const field=p.locator('.dialog textarea');await field.fill(text);
    await field.evaluate((el,{type,selected})=>{
      el.setSelectionRange(0,selected?el.value.length:0);
      // Dispatch only the page event. Synthetic events have no clipboard
      // default action, so the test supplies the field text separately.
      if(selected)clipTest.text=el.value;
      el.dispatchEvent(new ClipboardEvent(type,{bubbles:true,cancelable:true,clipboardData:new DataTransfer()}));
    },{type,selected});
    await key('Escape');await p.waitForFunction(()=>!a.ui.modal);
  };
  await inputEvent('copy',false,'CC');
  await blank();assert.deepEqual(await paste(),original);
  for(const kind of ['copy','cut']){
    await originalPage();assert(await write());
    await inputEvent(kind,true,'N#N');
    await blank();const out=await paste();
    assert.deepEqual(out.orders,[3]);assert.deepEqual(out.atoms.map(x=>x[0]),['N','N']);
  }
  // Leaving the page, unlike switching drawing tabs, releases the override.
  await originalPage();assert(await write());
  await p.evaluate(()=>{clipTest.text='CCN';window.dispatchEvent(new Event('blur'));});
  await blank();assert.deepEqual((await paste()).orders,[1,1]);
  assert.equal(await p.evaluate(()=>clipTest.reads),3);
  console.log('Text input copy/cut, collapsed selection and loss of focus selected the expected source.');
  // A delayed clipboard operation must not delete a selection or restore
  // its older copy after another write has won.
  await originalPage();await key('Control+a');
  await p.evaluate(()=>{clipTest.mode='hold';clipTest.inFlight=a.copy(true);});
  await p.waitForFunction(()=>!!clipTest.resolve);
  const stale=await p.evaluate(async()=>{
    const t=clipTest;
    t.mode='deny';const local=await be.copyText('C#N');
    t.resolve();const cut=await t.inFlight;
    return [!!local.localOnly,cut,await be.paste(),a.editor.selectedAtomIds().size];
  });
  assert.deepEqual(stale,[true,false,{fragment:null,text:'C#N'},2]);assert.deepEqual(await graph(),original);
  assert.deepEqual(await p.evaluate(async()=>{
    const t=clipTest;t.mode='hold';
    const late=be.copyText('CCC').then(()=>true,()=>false);
    t.mode='deny';await be.copyText('CO');
    t.reject(Error('late'));return [await late,(await be.paste()).text];
  }),[false,'CO']);
  // A delayed read after a newer local copy must not insert stale text.
  await blank();
  await p.evaluate(()=>{
    window.dispatchEvent(new Event('blur'));
    clipTest.pauseRead=true;clipTest.inFlight=a.paste();
  });
  await p.waitForFunction(()=>!!clipTest.finishRead);
  assert.deepEqual(await p.evaluate(async()=>{
    const t=clipTest;
    await be.copyText('CO');t.finishRead('CCN');await t.inFlight;
    return [a.doc.isEmpty(),(await be.paste()).text];
  }),[true,'CO']);
  console.log('Superseded cut, local write and pending read all left the current drawing and newest copy intact.');
},{secure:true,init:async p=>{
  await p.addInitScript(()=>{
    const t=window.clipTest={mode:'deny',text:'CCN',reads:0,writes:0,pastes:0,copies:0,messages:[]};
    const write=async()=>{
      t.writes++;
      if(t.mode==='hold')return new Promise((resolve,reject)=>{t.resolve=resolve;t.reject=reject;});
      throw Error('Permission denied in test');
    };
    t.api={write,writeText:write,readText:async()=>{
      t.reads++;
      if(t.pauseRead)return new Promise(resolve=>{t.finishRead=resolve;});
      return t.text;
    }};
    Object.defineProperty(navigator,'clipboard',{value:t.api,configurable:false});
  });
}});
