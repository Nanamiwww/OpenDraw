// Two-step oxidation drawing. From an empty page create each structure
// with the pointer and hotkeys. Use the inspector, layout, undo, file and
// export commands. The assertions read the resulting molecular graph.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const browser=require('./browser-local.cjs');
browser(async({p,frame})=>{
  const mouse=p.mouse,kb=p.keyboard;
  const rect=await p.locator('.canvas-svg').boundingBox(), X=Math.round(rect.x+212),Y=Math.round(rect.y+290);
  const key=async k=>{await kb.press(k);await frame();};
  const away=()=>mouse.move(X-213,Y-161);
  const tool=async k=>{await away();await key(k);};
  const place=async(x,y)=>p.evaluate(([x,y])=>{
    const e=a.editor,r=e.svg.getBoundingClientRect(),q=e.toScreen({x,y});
    return [r.left+q.x,r.top+q.y];
  },[x,y]);
  const at=q=>place(q.x,q.y);
  const save=async(name,fmt='')=>{
    if(fmt){await key('Control+e');await p.locator('#export-format').selectOption(fmt);await frame();}
    const wait=p.waitForEvent('download');
    if(fmt)await p.locator('.dialog .dfoot .primary').click();else await key('Control+s');
    const file=await wait,buf=fs.readFileSync(await file.path());
    if(process.env.QA_DIR)fs.writeFileSync(path.join(process.env.QA_DIR,name),buf);
    await frame();return {name,mimeType:'application/octet-stream',buffer:buf};
  };
  const reopen=async(file,n)=>{
    await key('Control+n');await p.waitForFunction(()=>a.tabs.available());
    const wait=p.waitForEvent('filechooser');await key('Control+o');
    await(await wait).setFiles(file);await p.waitForFunction(n=>a.doc.atoms.size===n,n);await frame();
  };

  const shot=async name=>{
    if(!process.env.QA_DIR)return;
    await frame();
    await p.screenshot({path:path.join(process.env.QA_DIR,name+'.png'),clip:rect,animations:'disabled'});
  };
  const graph=()=>p.evaluate(()=>{
    const d=a.doc,ed=a.editor;
    // Compare the serialized document model, where an absent and an
    // undefined optional style ID both mean the document's own style.
    return JSON.parse(JSON.stringify({atoms:[...d.atoms.values()],bonds:[...d.bonds.values()],texts:[...d.texts.values()],
      selected:[...ed.sel.atoms],arrows:[...d.arrows.values()],document:d.toJSON(),
      names:d.fragments().map(f=>io.identifiers(d,f).smiles),mark:a.history.position()}));
  });
  const point=async(u,w)=>place((u.x+w.x)/2,(u.y+w.y)/2);
  const stub=async atom=>{await mouse.move(...await at(atom));await frame();await key('1');};
  const oxygen=async atom=>{await mouse.move(...await at(atom));await frame();await key('o');};
  const deselect=async()=>{await away();await key('Escape');await tool('v');};
  const fit=async()=>{await deselect();await key('Control+0');await frame();};
  const next=async()=>{
    await key('Control+ArrowRight');await frame();
    const step=await graph();
    assert.ok(step.arrows.length>0);assert.ok(step.selected.length);
    return step.atoms.filter(q=>step.selected.includes(q.id));
  };
  await p.getByRole('button',{name:'开始绘制',exact:true}).click();
  await tool('b');await mouse.click(X,Y);await tool('v');
  const ring=await graph();assert.equal(ring.names[0],'c1ccccc1');
  await stub(ring.atoms[1]);await stub((await graph()).atoms.at(-1));
  await oxygen((await graph()).atoms.at(-1));
  const start=await graph();assert.deepEqual(start.names,['OCc1ccccc1']);
  await away();await key('Control+a');
  const aldehyde=await next();assert.equal(aldehyde.length,8);
  await fit();
  const alcO=aldehyde.find(u=>u.el==='O'),alcC=aldehyde.at(-2);
  const mid=await point(alcO,alcC);
  await mouse.move(...mid);await frame();await key('2');await away();
  const two=await graph();assert.deepEqual(two.names,['OCc1ccccc1','O=Cc1ccccc1']);
  await mouse.dblclick(...mid);await frame();
  const acid=await next();assert.equal(acid.length,8);
  await fit();
  const dbl=(await graph()).bonds.find(b=>b.order===2&&acid.some(q=>q.el==='O'&&[b.a,b.b].includes(q.id)));
  const c=acid.find(q=>q.el==='C'&&[dbl.a,dbl.b].includes(q.id));await stub(c);
  await oxygen((await graph()).atoms.at(-1));await fit();
  const made=await graph(),want=['OCc1ccccc1','O=Cc1ccccc1','O=C(O)c1ccccc1'];
  assert.deepEqual(made.names,want);
  await shot('reaction-bare');
  const primary=p.locator('.dialog .dfoot .primary');
  for (const [i,[top,bottom]] of [['PCC','CH2Cl2'],['[O]','H2O']].entries()){
    const r=(await graph()).arrows[i];
    await mouse.click(...await place((r.x1+r.x2)/2,(r.y1+r.y2)/2));await frame();
    await p.locator('.condition-open').click();
    await p.locator('#condition-above-reagent').fill(top);
    await p.locator('#condition-below-solvent').fill(bottom);
    await primary.click();await frame();
    await fit();
  }
  const before=await graph();assert.equal(before.texts.length,4);await shot('reaction-conditions');
  await key('Control+Shift+x');
  const dlg=p.locator('.dialog:has(.reaction-arrange)');
  await dlg.waitFor();await dlg.getByLabel('总宽',{exact:true}).selectOption('none');
  const rings=dlg.getByLabel('对齐相同环系');
  assert(await rings.isChecked());
  const image=dlg.locator('img:visible');
  await image.evaluate(i=>i.decode());await frame();
  const aligned=await image.getAttribute('src');
  await rings.uncheck();await frame();assert.notEqual(await image.getAttribute('src'),aligned);
  await rings.check();await frame();assert.equal(await image.getAttribute('src'),aligned);
  assert.deepEqual((await graph()).document,before.document);
  await dlg.getByRole('button',{name:'应用排版'}).click();await frame();await fit();
  const done=await graph();
  assert.notEqual(done.mark,before.mark);
  assert.deepEqual(done.names,want);
  // The copied acid is in graph traversal order, unlike the drawn alcohol.
  const oxygenIds=new Set(done.atoms.filter(t=>t.el==='O').map(t=>t.id));
  const outside=new Set(done.bonds.filter(b=>oxygenIds.has(b.a)||oxygenIds.has(b.b)).flatMap(b=>[b.a,b.b]));
  const rowY=[0,8,16].map((i,j)=>{
    const six=done.atoms.slice(i,[8,16,25][j]).filter(t=>!outside.has(t.id));
    assert.equal(six.length,6);
    return six.reduce((sum,t)=>sum+t.y,0)/6;
  });
  assert.ok(rowY.every(y=>Math.abs(y-done.arrows[0].y1)<1e-6),rowY.join(','));
  for(const group of [0,8,16]){
    const distances=s=>s.atoms.slice(group,group===16?25:group+8).map(t=>[t.x-s.atoms[group].x,t.y-s.atoms[group].y]);
    const a=distances(done).flat(),b=distances(before).flat();
    assert.ok(a.every((x,i)=>Math.abs(x-b[i])<1e-7));
  }
  for (const r of done.arrows) {
    assert(r.x1<r.x2&&Math.abs(r.y1-r.y2)<1e-6);
    const caps=done.texts.filter(t=>t.arrowAnchor?.id===r.id);
    assert.equal(caps.length,2);
    assert(caps.some(t=>t.y<r.y1)&&caps.some(t=>t.y>r.y1));
  }
  await key('Control+z');assert.deepEqual((await graph()).document,before.document);
  await key('Control+y');assert.deepEqual((await graph()).document,done.document);
  await fit();await shot('reaction-arranged');
  const native=await save('oxidation.chemdoc'),svg=await save('oxidation.svg','svg');
  await reopen(native,25);
  const open=await graph();
  assert.deepEqual(open.names,want);assert.deepEqual(open.arrows,done.arrows);assert.deepEqual(open.texts,done.texts);
  const saved=await save('oxidation-reopen.svg','svg');assert.deepEqual(saved.buffer,svg.buffer);
  assert.ok(!JSON.parse(native.buffer).requires.includes('ringAlignment'));
  await fit();await key('Control+Shift+x');
  await dlg.waitFor();assert.ok(await rings.isChecked());
  await dlg.getByLabel('编辑后自动排版').check();await frame();
  await dlg.getByRole('button',{name:'应用排版'}).click();await frame();await fit();
  const live=await save('oxidation-live.chemdoc'),serialized=JSON.parse(live.buffer);
  assert.ok(['editing','ringAlignment'].every(s=>serialized.requires.includes(s)));
  assert.equal(serialized.drawing.editRules.route.ringAxis,true);
  await reopen(live,25);await fit();
  const reopened=await graph();
  assert.deepEqual(reopened.names,want);
  assert.equal(reopened.document.editRules.route.ringAxis,true);
  await stub(reopened.atoms[4]);await away();await frame();
  const extended=await graph();
  assert.equal(extended.atoms.length,26);
  assert.equal(extended.document.editRules.route.ringAxis,true);
  for(const i of [0,8,16]){
    const ring=extended.atoms.slice(i,i===16?25:i+8).filter(t=>!outside.has(t.id));
    const y=ring.reduce((sum,t)=>sum+t.y,0)/6;
    assert.ok(extended.arrows.every(r=>Math.abs(r.y1-y)<1e-6),JSON.stringify([y,extended.arrows]));
  }
  await key('Control+z');assert.deepEqual((await graph()).document,reopened.document);
  // Applying the unchanged dialog must not mark a saved scheme dirty or
  // consume the redo that restores the substituent.
  const commit=async()=>{
    await dlg.getByRole('button',{name:'应用排版'}).click();await frame();await key('Escape');
  };
  const openLayout=async()=>{await key('Control+Shift+x');await dlg.waitFor();};
  const unchanged=async()=>{
    const state=await graph(),redo=await p.evaluate(()=>a.history.canRedo());
    await openLayout();await commit();
    const next=await graph();
    assert.deepEqual(next.document,state.document);
    assert.equal(await p.evaluate(()=>a.history.canRedo()),redo,'lost redo after reapplying layout');
    assert.equal(next.mark,state.mark,'empty undo step after reapplying layout');
  };
  assert.ok(await p.evaluate(()=>a.history.canRedo()));
  await unchanged();
  await key('Control+y');assert.deepEqual((await graph()).document,extended.document);
  await key('Control+z');assert.deepEqual((await graph()).document,reopened.document);
  await openLayout();
  assert.ok(await rings.isChecked());await rings.uncheck();await frame();
  await dlg.getByRole('button',{name:'应用排版'}).click();await frame();
  const ordinary=JSON.parse((await save('oxidation-live-regular.chemdoc')).buffer);
  assert.ok(!ordinary.requires.includes('ringAlignment')&&ordinary.requires.includes('editing'));
  // A preset may be displayed as a rounded custom width when reopened.
  // Do not replace the underlying width with its rounded display value.
  await key('Escape');await openLayout();
  await dlg.getByLabel('总宽',{exact:true}).selectOption('single');await frame();await commit();
  const column=await graph();assert.ok(column.document.editRules.route.width>200);
  await unchanged();
  await openLayout();await dlg.getByLabel('总宽 (cm)',{exact:true}).fill('9.125');await frame();await commit();
  const resized=await graph();
  assert.notEqual(resized.mark,column.mark);
  assert.ok(Math.abs(resized.document.editRules.route.width-9.125*72/2.54)<1e-7);
  await unchanged();
  await key('Control+z');assert.deepEqual((await graph()).document,column.document);
  await unchanged();
  await key('Control+y');assert.deepEqual((await graph()).document,resized.document);
  console.log('Drawing a route from scratch: '+want.join(' > ')+', anchored conditions, layout, undo/redo, file and SVG');
},{width:1600,height:900,scale:1.25}).catch(e=>{console.error(e);process.exitCode=1});