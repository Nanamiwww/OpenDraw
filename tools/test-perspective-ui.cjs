const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const sample=path.resolve(__dirname,'../examples/perspective-before.chemdoc');
const output=process.env.OD_VIEW_PROOF;
require('./browser-local.cjs')(async({p,frame,closeSavedTab})=>{
  const press=async k=>{await p.keyboard.press(k);await frame();};
  const open=async file=>{
    await p.waitForFunction(()=>a.tabs.available()); // (a dialog or a save may still be closing)
    const done=p.waitForEvent('filechooser');
    await press('Control+o');await (await done).setFiles(file);
    await p.waitForFunction(()=>a.doc.atoms.size===8);
    await frame();
  };
  const download=async(fn,name)=>{
    const saved=p.waitForEvent('download',{timeout:6500});
    await fn();
    const file=await saved;
    if(output) await file.saveAs(path.join(output,name));
    return fs.readFile(await file.path());
  };
  const saveSvg=async name=>{
    await press('Control+e');
    await p.locator('.dialog select').first().selectOption('svg');
    return (await download(()=>p.locator('.dialog .dfoot .primary').click(),name)).toString('utf8');
  };
  const state=()=>p.evaluate(async()=>{
    const {smiles,inchi,stereo}=io.identifiers(a.doc);
    const {nameStale}=await import('./js/identity.js');
    const t=[...a.doc.texts.values()][0];
    return {chem:{smiles,inchi,stereo,bonds:[...a.doc.bonds.values()],stale:nameStale(a.doc,t),name:t.text},
      atoms:[...a.doc.atoms.values()],mark:a.history.position()};
  });
  const screenshot=async name=>{
    if (output) await p.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});
  };
  const choose=async name=>{
    await p.locator('#menubar button').getByText('结构',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('变换与透视',{exact:true}).hover();
    await p.locator('#popups .mi-label').getByText(name,{exact:true}).click();await frame();
  };
  const handle=p.locator('.tilt-handle circle');
  const dragFrom=async (box,dx,dy)=>{
    const x=box.x+box.width/2, y=box.y+box.height/2;
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x+dx,y+dy,{steps:9});await frame();
  };
  const release=async()=>{await p.mouse.up();await frame();};
  const select=async()=>{await press('Control+a');await press('Control+2');};
  await open(sample);await select();
  const initial=await state();
  assert.equal(initial.chem.stale,null);
  assert.equal(initial.chem.name,'(1R,3R)-1,3-二甲基环己烷');
  assert.equal(initial.chem.smiles,'C[C@@H]1CCC[C@@H](C)C1');
  assert(initial.chem.inchi);
  const originalSvg=await saveSvg('paper-original.svg');
  await frame();
  const path0=await p.locator('.layer-scene').innerHTML();
  await dragFrom(await handle.boundingBox(),40,80);
  assert.notEqual(await p.locator('.layer-scene').innerHTML(),path0);
  assert.deepEqual(await state(),initial,'dragging never writes preview into document');
  await press('Escape');await release();
  assert.equal(await p.locator('.layer-scene').innerHTML(),path0);
  assert.deepEqual(await state(),initial);
  await choose('结构透视');
  assert.equal(await p.locator('#sbHint').innerText(),'拖动调整结构透视');
  assert.match(await p.locator('.tilt-action').getAttribute('title'),/Shift.*Alt.*Esc/);
  const bounds=await p.locator('.layer-scene').boundingBox();
  const start={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height*.32,width:0,height:0};
  await dragFrom(start,-30,105);
  const partial=await p.locator('.layer-scene').innerHTML();
  assert.notEqual(partial,path0);
  assert.equal(await p.locator('.tilt-readout').count(),1);
  assert.equal(await p.locator('#sbHint').innerText(),'结构透视');
  assert.equal(await p.locator('#toasts .brief').count(),0);
  assert(!/修改结构后|手动改名| · /.test(await p.locator('.caption-props').innerText()));
  await screenshot('paper-drag');
  await release();
  const result=await state();
  assert.notEqual(initial.mark,result.mark);
  assert.deepEqual(result.chem,initial.chem);
  assert(result.atoms.every(t=>t.tilt && Math.hypot(t.tilt.x,t.tilt.y)>50));
  assert.equal(await p.locator('.layer-scene').innerHTML(),partial);
  await press('Control+z');assert.deepEqual(await state(),initial);
  await press('Control+y');assert.deepEqual(await state(),result);
  await select();
  const file=await download(()=>press('Control+s'),'paper-tilted.chemdoc');
  assert(JSON.parse(file).atoms.every(a=>a.tilt));
  const changedSvg=await saveSvg('paper-tilted.svg');
  assert.notEqual(changedSvg,originalSvg);
  assert(!/tilt-handle|tilt-readout|(?:[A-Z]:\\|file:)/.test(changedSvg));
  assert(new Set([...changedSvg.matchAll(/<line [^>]*stroke-width="([^"]+)/g)].map(m=>m[1])).size>2);
  assert(changedSvg.includes('<polygon') && changedSvg.includes('二甲基环己烷'));
  await closeSavedTab();
  assert.equal(await p.evaluate(()=>a.doc.atoms.size),0);
  await open({name:'paper-tilted.chemdoc',mimeType:'application/octet-stream',buffer:file});
  const loaded=await state();
  assert.deepEqual(loaded.atoms,result.atoms);assert.deepEqual(loaded.chem,initial.chem);
  await select();
  assert.equal(await saveSvg('paper-reopened.svg'),changedSvg);
  await choose('近粗远细');
  assert((await state()).atoms.every(a=>a.tilt.plain));
  await choose('近粗远细');assert.deepEqual((await state()).atoms,result.atoms);
  await choose('还原正视图');
  assert.deepEqual((await state()).chem,initial.chem);
  for(const [i,t] of (await state()).atoms.entries()) {
    assert(!t.tilt && Math.hypot(t.x-initial.atoms[i].x,t.y-initial.atoms[i].y)<1e-7);
  }
  await dragFrom(await handle.boundingBox(),81,26);await release();
  assert.deepEqual((await state()).chem,initial.chem);
  const before=await state();
  await press('Control+Shift+d');await press('ArrowDown');await press('Enter');
  const after=await state();
  assert.deepEqual(after.chem,initial.chem);
  assert.notEqual(after.atoms[0].tilt.y,before.atoms[0].tilt.y);
  await press('Escape');
  const target=await p.evaluate(()=>{
    const ed=a.editor, rect=ed.svg.getBoundingClientRect();
    const q=ed.toScreen(a.doc.atoms.get(13));
    return [rect.x+q.x,rect.y+q.y];
  });
  await p.mouse.move(...target);await frame();await press('f');
  assert.equal(await p.evaluate(()=>a.doc.atoms.get(13).el),'F','edit the projected methyl endpoint');
  await press('Control+z');assert.deepEqual((await state()).chem,initial.chem);
  // Reapplying a paper style must measure the front view. Normalizing
  // foreshortened lengths changes the molecule size just because it tilts.
  await press('Control+a');
  const preset=async (name,selected)=>{
    await p.locator('#styleSwitch').click();
    await p.locator('.sp-item').filter({hasText:name}).first().click();
    await p.getByRole('button',{name:selected?'仅应用到选中结构':'应用到整个文档',exact:true}).click();
    await frame();
  };
  const frontLengths=()=>p.evaluate(async()=>{
    const map=(await import('./js/perspective.js')).viewIndex(a.doc);
    return [...a.doc.bonds.values()].map(b=>{
      const q=map.get(b.a),r=map.get(b.b);
      return Math.hypot(q.x-r.x,q.y-r.y);
    });
  });
  // The historical fixture stores a rounded ACS column of 8.47 cm. A
  // first application genuinely switches to today's unrounded preset.
  const legacy=await state();
  await preset('ACS 1996',false);
  const untouched=await state();
  assert.deepEqual(untouched.atoms,legacy.atoms);
  assert.notEqual(untouched.mark,legacy.mark);
  assert.ok(!await p.evaluate(()=>a.history.canRedo()));
  await press('ArrowRight');await press('Control+z');await press('Control+a');
  assert.ok(await p.evaluate(()=>a.history.canRedo()));
  for(const selected of [false,true]){
    await preset('ACS 1996',selected);
    assert.deepEqual(await state(),untouched,'same style, same 2D geometry and history');
    assert.ok(await p.evaluate(()=>a.history.canRedo()));
  }
  await press('Control+y');
  assert.notDeepEqual((await state()).atoms,untouched.atoms);
  await press('Control+z');await press('Control+a');
  for(const selected of [true,false]){
    await preset('RSC',selected);
    const applied=await state();
    assert.notEqual(applied.mark,untouched.mark);
    const graph=chem=>({...chem,bonds:chem.bonds.map(({sid,...bond})=>bond)});
    assert.deepEqual(graph(applied.chem),graph(initial.chem));
    assert.ok((await frontLengths()).every(x=>Math.abs(x-12.2)<1e-7));
    await preset('RSC',selected);assert.deepEqual(await state(),applied);
    await press('Control+z');await press('Control+a');
    assert.deepEqual(await state(),untouched);
    assert.ok((await frontLengths()).every(x=>Math.abs(x-14.4)<1e-7));
  }
  // A confirmed whole-sheet style still sets the next document's preset,
  // even after undoing a real style switch on the current sheet.
  assert.equal(await p.evaluate(()=>a.settings.defaultStyle),'rsc');
  await preset('ACS 1996',false);
  assert.deepEqual(await state(),untouched);
  assert.ok(await p.evaluate(()=>a.history.canRedo()));
  assert.equal(await p.evaluate(()=>a.settings.defaultStyle),'acs1996');
  await press('Control+n');await p.waitForFunction(()=>a.tabs.available()&&!a.doc.atoms.size);
  assert.equal(await p.evaluate(()=>a.doc.style.id),'acs1996');
  console.log('Perspective via menu, handle and keyboard: preview, cancel, undo/redo, save, reopen, SVG equality, ink weights, atom editing and two stereocentres passed.');
},{width:1348,height:854,scale:1}).catch(e=>{console.error(e);process.exitCode=1;});
