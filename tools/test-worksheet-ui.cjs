const probe = require('./browser-local.cjs'), assert = require('node:assert/strict'), fs = require('node:fs');
probe(async({p,frame})=>{
  const load=async Text=>{
    assert(await p.evaluate(Text=>!!a.loadFileData({Name:'reaction.chemdoc',Text}),Text));
    await frame();
  };
  const open=async()=>{
    await p.evaluate(()=>{a.editor.clearSelection();a.ui.showAnalysis('reaction')});
    await p.locator('.lab-amount').nth(3).waitFor();await frame();
  };
  const close=async()=>{await p.keyboard.press('Escape');await frame();assert(!await p.evaluate(()=>!!a.ui.modal))};
  const keep=p.locator('.lab-keep');
  const get=async()=>p.locator('.lab-amount').evaluateAll(es=>es.map(e=>e.value));
  const inputs=['100','60','110','10'];
  const file=fs.readFileSync('examples/esterification.chemdoc','utf8');
  await load(file);await open();
  assert(!await keep.isChecked());
  assert.doesNotMatch(await p.locator('.lab-info').innerText(),/\b(?:true|false|null|undefined)\b/);
  for(const [i,n] of inputs.entries())await p.locator('.lab-amount').nth(i).fill(n);
  await p.locator('.dock-actions .dock-bottom').click();
  for(const [width,height] of [[1360,812],[1366,768],[960,600],[1280,720],[1440,900]]){
    await p.setViewportSize({width,height});await frame();
    const [visible,canEdit]=await p.evaluate(()=>{
      const v=document.querySelector('.lab-view'),r=v.querySelector('tbody tr:last-child select');
      return [r.getBoundingClientRect().bottom<=v.getBoundingClientRect().top+v.clientHeight+1,!r.disabled];
    });
    assert(visible&&canEdit,'last reactant/product must be reachable at '+width);
  }
  await close();
  assert(await p.evaluate(()=>!a.dirty&&!a.doc.toJSON().measurements));
  await p.evaluate(()=>{a.editor.svg.focus()});await p.keyboard.press('Control+a');await p.keyboard.press('ArrowRight');
  await open();assert.deepEqual(await get(),inputs);await close();
  await p.evaluate(()=>a.history.undo());await open();assert.deepEqual(await get(),inputs);await close();
  await p.evaluate(()=>a.history.run(()=>{a.doc.addText(0,50,'test');}));
  await open();assert.deepEqual(await get(),inputs);await keep.check();await close();
  const snapshot=async()=>p.evaluate(()=>a.doc.toJSON());
  const data=await snapshot();
  assert.equal(data.measurements.length,4);
  await p.evaluate(()=>a.history.undo());assert(!(await snapshot()).measurements);
  await p.evaluate(()=>a.history.redo());assert.deepEqual((await snapshot()).measurements,data.measurements);
  await load(JSON.stringify(data));await open();assert(await keep.isChecked());assert.deepEqual(await get(),inputs);
  await close();assert(!(await p.evaluate(()=>a.dirty)));
  // Switch the order of both reagents by translation. Rows must follow IDs.
  await p.evaluate(()=>a.history.run(()=>{
    const ids=a.doc.toJSON().measurements[0].ids;
    for(const id of ids)a.doc.atoms.get(id).y+=300;
    a.doc.touchGeometry();
  }));
  await open();assert.deepEqual(await get(),['60','110','10','100']);await close();
  await p.evaluate(()=>a.history.undo());
  await p.evaluate(()=>a.history.run(()=>{
    const id=a.doc.toJSON().measurements[1].ids[0];a.doc.atoms.get(id).iso=13;a.doc.touch();
  }));
  assert.equal((await snapshot()).measurements.length,3);
  await open();assert.deepEqual(await get(),['100','','110','10']);await close();
  await p.evaluate(()=>a.history.undo());await open();assert.deepEqual(await get(),inputs);
  await keep.uncheck();await close();assert(!(await snapshot()).measurements);
  await load(file);await open();assert.deepEqual(await get(),['','','','']);await close();
  // Bad references, duplicates and unrecognized units cannot enter the document.
  const invalid=await p.evaluate(data=>{
    const first=data.measurements[0];
    data.measurements=[{...first,step:-2},{...first,ids:[-1]},{...first,unit:'kg'},{...first,amount:'x'.repeat(19)},first,first];
    return D.fromJSON(data).toJSON().measurements;
  },data);
  assert.deepEqual(invalid,[data.measurements[0]]);
  // Quantities can precede the first arrow. A newly drawn single step
  // must adopt them and an opt-out must remove the entire persisted table.
  const pairPage=await p.evaluate(()=>{
    const d=new D();
    for(const [x,y,el] of [[-70,0,'O'],[90,0,'O'],[-70,55,'C'],[90,55,'C']])d.addAtom(x,y,{el});
    return JSON.stringify(d.toJSON());
  });
  const more=async(ids=[])=>{
    await p.evaluate(ids=>{
      a.editor.clearSelection();
      for(const id of ids)a.editor.sel.atoms.add(id);
      a.editor.selectionChanged();a.ui.showAnalysis('reaction');
    },ids);
    await p.locator('.lab-amount').first().waitFor();await frame();
  };
  const fillRow=async(i,amt,role)=>{
    const row=p.locator('.lab-view tbody tr').nth(i);
    if(role)await row.locator('select').first().selectOption(role);
    await row.locator('select').nth(1).selectOption('mmol');
    await row.locator('.lab-amount').fill(amt);
  };
  const arrow=()=>p.evaluate(()=>a.history.run(()=>{a.doc.addArrow(-15,22,25,22);}));
  for(const save of [false,true]){
    await load(pairPage);await more();
    for(let i=0;i<4;i++)await fillRow(i,inputs[i],i%2?'out':'in');
    if(save)await keep.check();
    await close();await arrow();await more();
    assert.deepEqual(await get(),inputs);
    assert.equal(await keep.isChecked(),save);
    if(save){
      assert((await snapshot()).measurements.every(r=>r.step>0));
      await keep.uncheck();
    }
    await close();assert(!(await snapshot()).measurements);
    if(save){
      await p.evaluate(()=>a.history.undo());
      assert.equal((await snapshot()).measurements.length,4);
      await p.evaluate(()=>a.history.redo());
      assert(!(await snapshot()).measurements);
    }
    await arrow();assert(!(await snapshot()).measurements);
  }
  // Do not calculate yield against a previous, invisible limiting reagent.
  const yieldOf=()=>p.evaluate(async()=>{
    const {savedYield}=await import('./js/conditions.js');
    return savedYield(a.doc,a.doc.arrows.values().next().value)?.value;
  });
  const scopeList=p.locator('.lab-bar select').first();
  await load(pairPage);await arrow();await more([1,2]);
  await fillRow(0,'0.5');await fillRow(1,'');await keep.check();await close();
  await more([3,4]);assert(!await keep.isChecked());
  assert(await p.locator('.lab-clear-all').isVisible());
  await fillRow(0,'1');await fillRow(1,'0.4');
  assert.match(await p.locator('.lab-view').innerText(),/40\.0/);
  await keep.check();await close();
  assert.deepEqual((await snapshot()).measurements.map(r=>r.ids),[[3],[4]]);
  assert.equal(await yieldOf(),'40.0%');
  await more();assert.equal(await scopeList.inputValue(),'saved');assert.deepEqual(await get(),['1','0.4']);await close();
  await p.evaluate(()=>a.history.undo());assert.deepEqual((await snapshot()).measurements.map(r=>r.ids),[[1],[2]]);
  await p.evaluate(()=>a.history.redo());assert.equal(await yieldOf(),'40.0%');
  // Edits made before narrowing the view can be kept privately, but are
  // excluded from a new saved selection.
  await load(pairPage);await arrow();await more([3,4]);await scopeList.selectOption('all');
  await fillRow(0,'0.5');await fillRow(1,'');await fillRow(2,'1');await fillRow(3,'0.4');
  await scopeList.selectOption('selected');await keep.check();await close();
  assert.deepEqual((await snapshot()).measurements.map(r=>r.ids),[[3],[4]]);
  assert.equal(await yieldOf(),'40.0%');
  await more([1,2]);await close();assert.equal(await yieldOf(),'40.0%');
  await more();await p.locator('.lab-coeff').first().fill('');await close();
  assert.equal(await yieldOf(),undefined);
  assert(await p.evaluate(async()=> (await import('./js/structure-checks.js')).reviewStructure(a.doc).partial));
  await p.evaluate(()=>a.history.undo());
  await p.evaluate(()=>a.history.run(()=>{a.doc.arrows.values().next().value.kind='resonance';a.doc.touch();}));
  assert(!(await snapshot()).measurements);
  assert.equal(await yieldOf(),undefined);
  await p.evaluate(()=>a.history.undo());assert.equal(await yieldOf(),'40.0%');
  await arrow();await more();assert(!await keep.isChecked());
  await p.locator('.lab-clear-all').check();await close();
  assert(!(await snapshot()).measurements);
  await p.evaluate(()=>a.history.undo());assert.equal(await yieldOf(),'40.0%');
  // Trial values on an overlapping selection remain tab-local. Neither
  // reopening that selection nor switching back to the saved table may
  // replace the other view's values or change the persisted yield.
  const example=fs.readFileSync('examples/reaction-worksheet.chemdoc','utf8');
  await load(example);
  const original=await snapshot(),first=original.measurements[0].ids;
  await more([first[0]]);assert(!await keep.isChecked());assert.deepEqual(await get(),['1']);
  await p.locator('.lab-amount').first().fill('2');
  await close();await more(first);assert.deepEqual(await get(),['2']);
  await scopeList.selectOption('all');assert.deepEqual(await get(),['1','3','75','']);
  assert(await keep.isChecked());
  await scopeList.selectOption('selected');assert.deepEqual(await get(),['2']);
  await p.locator('.lab-amount').first().fill('2.5');
  await scopeList.selectOption('all');assert.deepEqual(await get(),['1','3','75','']);await close();
  assert.deepEqual(await snapshot(),original);assert.equal(await yieldOf(),'85.1%');
  await more(first);assert.deepEqual(await get(),['2.5']);await close();
  await more();assert.deepEqual(await get(),['1','3','75','']);await close();
  await load(example);await more(first);assert.deepEqual(await get(),['1']);await close();
  // An untitled tab can be reused after undoing back to a blank sheet.
  // Even identical atom and arrow IDs must not restore another file's trial.
  const blankId=await p.evaluate(()=>{
    const tab=a.tabs.create();
    a.history.run(()=>{
      for(const x of [-70,90])a.doc.addAtom(x,0,{el:'O'});
      a.doc.addArrow(-15,0,25,0);
    });
    return tab.id;
  });
  await more();await fillRow(0,'1','in');await fillRow(1,'0.5','out');
  await keep.check();await close();
  const second=await snapshot(),water=second.measurements[0].ids;
  await more(water);assert(!await keep.isChecked());await fillRow(0,'77');await close();
  await more(water);assert.deepEqual(await get(),['77']);await close();
  assert(await p.evaluate(()=>{
    for(let i=0;i<4&&a.history.canUndo();i++)a.history.undo();
    return a.tabs.reusableBlank()&&a.history.canRedo();
  }));
  second.measurements[0].amount='1.5';
  await load(JSON.stringify(second));
  assert.equal(await p.evaluate(()=>a.tabs.active.id),blankId);
  await more(water);assert.deepEqual(await get(),['1.5']);await close();
  await more();assert.deepEqual(await get(),['1.5','0.5']);await close();
  assert(await p.evaluate(()=>!a.dirty&&!a.history.canRedo()));
  console.log('Worksheet input survives layout, reordering, undo and file round trip. Edited participant, opt-out and malformed input checked.');
},{width:1360,height:812,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1});
