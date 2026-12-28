// Keyboard, file picker, import menu and actual recovery database in an
// isolated page. The clipboard sender and receiver are both in memory.
const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const files=await p.evaluate(async()=>{
    const N=await import('./js/native-file.js');
    const rs=(await import('./js/recovery.js')).recoveryStore;
    if(be.desktop||rs.onDisk)throw Error('Temporary web context required');
    const t=window.transfer={N,rs,copies:[],incoming:null,errors:[]};
    be.copy=async payload=>{t.incoming={fragment:payload.fragment};t.copies.push(payload.fragment);return '';};
    be.paste=async()=>t.incoming;
    const toast=a.ui.toast.bind(a.ui);
    a.ui.toast=(message,level,...args)=>{if(level==='err')t.errors.push(String(message));return toast(message,level,...args);};
    const d=new D(),first=d.addRecord('Sample',[['Batch','A'],['Batch','B']]),second=d.addRecord('Ion',[['Charge','-1']]);
    const x=d.addAtom(0,0,{rec:first.id}),y=d.addAtom(14,0,{el:'O',rec:first.id,iso:18});
    d.addAtom(60,0,{el:'Cl',charge:-1,rec:second.id});
    d.addBond(x.id,y.id,{order:2});
    const ordinary=N.nativeText(d,D.fromJSON);
    Object.assign(x,{label:'[C,N]',charge:1,cdElements:'6 7'});d.touch();
    return {ordinary,charged:N.nativeText(d,D.fromJSON)};
  });
  const choose=async(name,body,insert=false)=>{
    await p.waitForFunction(()=>a.tabs.available());
    const event=p.waitForEvent('filechooser');
    if(insert){
      await p.locator('#menubar button').getByText('文件',{exact:true}).click();
      await p.locator('#popups .mi-label').getByText('导入',{exact:true}).hover();
      await p.locator('#popups .mi-label').getByText('导入文件到画布…',{exact:true}).click();
    }else await key('Control+o');
    await(await event).setFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from(body)});
    await frame();
  };
  const expectAtoms=async n=>{await p.waitForFunction(n=>a.doc.atoms.size===n,n);await frame();};
  const copy=async(cut=false)=>{
    const count=await p.evaluate(()=>transfer.copies.length);
    await key(cut?'Control+x':'Control+c');
    await p.waitForFunction(n=>transfer.copies.length>n,count);await frame();
    return p.evaluate(()=>transfer.copies.at(-1));
  };
  const facts=()=>p.evaluate(()=>({
    atoms:[...a.doc.atoms.values()].map(x=>[x.el,x.iso,x.charge,x.cdElements||'']),
    orders:[...a.doc.bonds.values()].map(b=>b.order),
    props:a.doc.usedRecords().map(r=>r.props)
  }));
  const snapshot=()=>p.evaluate(async()=>{
    await a.recQueue;
    const t=transfer;
    return {tab:a.tabs.active.id,document:t.N.nativeText(a.doc,D.fromJSON),dirty:a.dirty,
      undo:a.history.marks.slice(),redo:a.history.redoMarks.slice(),
      selection:Object.fromEntries(Object.entries(a.editor.sel).map(([k,s])=>[k,[...s]])),
      backup:await t.rs.readObserved(a.tabs.active.recCur)};
  });
  await choose('records.chemdoc',files.ordinary);await expectAtoms(3);
  const source=await facts();assert.deepEqual(source.orders,[2]);
  await key('Control+a');const fragment=await copy();
  await key('Control+n');await key('Control+v');await expectAtoms(3);
  assert.deepEqual(await facts(),source);
  await key('Control+d');await expectAtoms(6);
  assert.deepEqual((await facts()).props,[...source.props,...source.props]);
  await key('Control+z');await expectAtoms(3);
  await p.evaluate(()=>a.writeAutosave());
  const start=await snapshot();assert(start.backup&&start.redo.length===1);
  const fail=async run=>{
    const i=await p.evaluate(()=>transfer.errors.length);
    await run();await p.waitForFunction(n=>transfer.errors.length>n,i);
    assert.deepEqual(await snapshot(),start);
  };
  const paste=async incoming=>{
    await p.evaluate(data=>{transfer.incoming=data;},incoming);await key('Control+v');
  };
  const fallback={text:'CCO',cdxml:'<CDXML><page><fragment><n id="1" p="0 0" Element="8"/></fragment></page></CDXML>'};
  for(const damaged of ['{','null','{}','{"atoms":[]}',fragment.slice(0,-12)])
    await fail(()=>paste({...fallback,fragment:damaged}));
  for(const change of [
    r=>r.bonds[0].b=51,r=>r.bonds[0].order=4,r=>delete r.atoms[0].x,
    r=>r.atoms[1].charge=null,r=>r.atoms[0].rec=12,
    r=>{delete r.format;delete r.version;r.bonds[0].stereo='ambiguous';}
  ]){
    const raw=JSON.parse(fragment);change(raw);const bad=JSON.stringify(raw);
    await fail(()=>paste({...fallback,fragment:bad}));
    await fail(()=>paste({...fallback,text:bad}));
  }
  const raw=JSON.parse(files.ordinary);delete raw.format;delete raw.version;raw.bonds[0].order=4;
  for(const insert of [false,true])await fail(()=>choose('broken.chemdoc',JSON.stringify(raw),insert));
  await key('Control+y');await expectAtoms(6);await key('Control+z');await expectAtoms(3);
  assert.deepEqual(await facts(),source);
  await key('Control+a');await copy(true);await expectAtoms(0);
  await key('Control+n');await key('Control+v');await expectAtoms(3);
  assert.deepEqual(await facts(),source);
  await key('Control+n');
  await paste({text:'{"atoms":[{"id":1,"x":1,"y":0},{"id":2,"x":2,"y":0,"el":"O"}],"bonds":[{"a":1,"b":2}]}'});
  await expectAtoms(2);assert.deepEqual((await facts()).orders,[1]);
  await key('Control+n');await choose('charged.chemdoc',files.charged);await expectAtoms(3);
  const charged=await facts();await key('Control+a');
  const marked=JSON.parse(await copy());assert(marked.requires.includes('chargedElementList'));
  await key('Control+n');await key('Control+v');await expectAtoms(3);
  assert.deepEqual(await facts(),charged);await key('Control+d');await expectAtoms(6);
  await key('Control+z');assert.deepEqual(await facts(),charged);
  console.log('Ctrl+C/X/V, Ctrl+D, cross-document records, legacy text and charged list passed. 19 rejected inputs retained the draft, selection, backup and redo branch.');
});
