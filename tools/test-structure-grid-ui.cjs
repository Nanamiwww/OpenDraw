const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(async()=>{
    const d=a.doc;
    const ids=[];
    for (const x of [-50,70,190]) ids.push(io.addMolToDoc(d,io.smilesToMol('CC(=O)Oc1ccccc1C(=O)O'),{center:{x,y:0}}).atoms);
    a.editor.fit(); a.editor.render();a.ui.refresh();
    for(const group of ids) await a.generateNames('zh',group);
    a.editor.selectAll();a.ui.refresh();
  });
  await frame();
  const state=()=>p.evaluate(()=>({data:a.doc.toJSON(),mark:a.history.position()}));
  const start=await state();
  const open=async()=>{
    await p.locator('#menubar button').getByText('结构',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('布局与样式',{exact:true}).hover();
    await p.locator('#popups').getByText('结构网格排版…',{exact:true}).click();
    await p.locator('.grid-preview img').waitFor();
  };
  const apply=p.getByRole('button',{name:'应用排版'}), cols=p.getByLabel('列数',{exact:true});
  await open();
  await cols.fill('1.5'); assert(await apply.isDisabled());
  await cols.fill('3'); assert(await apply.isEnabled());
  await p.locator('.grid-presets button').first().click();
  assert.equal(await cols.inputValue(),'2');
  assert.deepEqual(await state(),start);
  await p.keyboard.press('Escape');
  assert.deepEqual(await state(),start);
  await p.locator('.inspect-grid').click();
  await cols.fill('3');await p.getByLabel('间距 (pt)').fill('14');
  await p.locator('.grid-preview img').evaluate(el=>el.decode());
  await apply.click();await frame();
  const after=await state();
  assert.notEqual(after.mark,start.mark);
  assert.equal(new Set(after.data.texts.map(t=>t.y)).size,1);
  assert(await p.evaluate(async()=>{
    const {nameStale}=await import('./js/identity.js');
    return a.editor.sel.texts.size===3 && [...a.doc.texts.values()].every(t=>!nameStale(a.doc,t));
  }));
  await p.keyboard.press('Control+z');await frame();assert.deepEqual(await state(),start);
  await p.keyboard.press('Control+y');await frame();assert.deepEqual(await state(),after);
  console.log('Grid preview, column fitting, automatic names, cancel, undo and redo passed.');
}).catch(e=>{console.error(e);process.exitCode=1;});
