const assert=require('node:assert/strict'),probe=require('./browser-local.cjs');
probe(async({p,frame})=>{
  const prefs=async()=>{await p.evaluate(()=>a.editor.svg.focus());await p.keyboard.press('Control+,');await p.locator('.preferences').waitFor()};
  const close=async()=>{await p.keyboard.press('Escape');await p.waitForFunction(()=>!a.ui.modal);await frame()};
  const inputs=p.locator('.pref-appearance input');
  const ink=()=>p.evaluate(()=>a.editor.sceneLayer.innerHTML);
  // Include the full PDF in the byte-for-byte comparison. Its timestamp
  // must refer to the same instant in all three samples.
  await p.clock.setFixedTime(new Date('2026-01-01T12:34:56Z'));
  const stamp=()=>p.evaluate(async()=>{
    const e=await import('./js/exporter.js'), d=a.doc;
    const data=[JSON.stringify(d.toJSON()),e.makeSvg(d),e.makeEmf(d),(await e.makePng(d,null,{dpi:100})).png,(await e.makeTiff(d,null,{dpi:100})).tiff,(await e.makePdf(d)).pdf];
    if (data.some(x=>!(x?.length>50)))throw Error('Empty export '+data.map(x=>x?.length));
    return data.map(x=>typeof x==='string'?x:Array.from(x));
  });
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),undefined);
  await p.evaluate(()=>{
    a.history.run(()=>a.insertChemText(a.doc,'C[C@H](O)N',{x:0,y:0}));a.editor.fit();a.editor.clearSelection();a.editor.requestRender();
    window.themeChanges=[];
    be.setWindowTheme=dark=>themeChanges.push(dark);
  });await frame();
  await p.waitForFunction(()=>a.editor.sceneLayer.childElementCount>0);
  const before=await stamp(),light=await ink();assert.match(light,/#000000/);
  await prefs();assert.equal(await p.locator('.pref-route').count(),3);assert(await inputs.nth(1).isDisabled());
  await inputs.first().check();await frame();assert.notEqual(await ink(),light);assert.deepEqual(await stamp(),before);
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark');
  await inputs.nth(1).check();await frame();assert.equal(await ink(),light);
  assert.equal(await p.locator('#canvasWrap').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
  assert.deepEqual(await stamp(),before);
  await close();
  await p.evaluate(()=>{
    a.ui.setDesktop(true);
    be.oleStatus=async()=>({Supported:true,Registered:false});
    be.fileAssociationStatus=async()=>({Supported:true,Types:[]});
  });
  for(const [k,sel] of Object.entries({language:'.lang-choices',hotkeys:'.hotkey-list',abbreviations:'.nick-list',files:'.dialog .hint',office:'.olereg'})){
    await prefs();assert.equal(await p.locator('.pref-route').count(),5);
    await p.locator('[data-pref='+k+']').click();
    await p.locator(sel).first().waitFor();assert.equal(await p.locator('.modal-back').count(),1);await close();
  }
  assert.equal(await p.evaluate(()=>a.history.canUndo()),true);
  await p.evaluate(()=>a.history.undo());await frame();assert.equal(await p.evaluate(()=>a.doc.atoms.size),0);
  assert.deepEqual(await p.evaluate(()=>themeChanges),[true,true]);
  await p.reload();await p.waitForFunction(()=>window.__app?.ui?.menuDefs&&document.documentElement.dataset.paper==='white');
  await p.evaluate(()=>{window.a=__app; a.ui.menuActions().find(it=>it.label==='深色模式').run()});
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),undefined);
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ss.settings')).darkMode),false);
  await p.reload();await p.waitForFunction(()=>window.__app?.editor?.svg);
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),undefined);
  console.log('Preferences routes, keyboard, light default, dark canvas, white paper, persistence and unchanged document/SVG/EMF/PNG/TIFF/PDF passed.');
}).catch(e=>{console.error(e);process.exitCode=1});
