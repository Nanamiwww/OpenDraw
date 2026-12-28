// Conditions and route layout are one explicit editor transaction. Exercise
// the actual inspector, dialog, keyboard handling, history, save and export.
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');

probe(async({p,frame,closeSavedTab})=>{
  const dlg=p.locator('.dialog:has(.conditions-editor)');
  const ok=dlg.locator('.dfoot .primary'),arrange=dlg.locator('.condition-layout input');
  const library=dlg.locator('.condition-templates'),field=k=>dlg.locator('#condition-'+k);
  const key=async k=>{await p.keyboard.press(k);await frame();};
  async function load(file){
    const epoch=await p.evaluate(()=>a.docEpoch);
    const w=p.waitForEvent('filechooser');await key('Control+o');
    await(await w).setFiles(file);
    await probe.until(p,before=>a.docEpoch!==before&&a.tabs.available()&&!a.history.pending,epoch);
    await key('Escape');await key('Control+0');
  }
  async function edit(...ids){
    await key('Escape');
    for(const [i,id]of ids.entries()){
      const pos=await p.evaluate(id=>{
        const r=a.doc.arrows.get(id),ed=a.editor,b=ed.svg.getBoundingClientRect();
        const q=ed.toScreen({x:(r.x1+r.x2)/2,y:(r.y1+r.y2)/2});
        return [q.x+b.left,q.y+b.top];
      },id);
      if(i)await p.keyboard.down('Shift');await p.mouse.click(...pos);
      if(i)await p.keyboard.up('Shift');await frame();
      assert(await p.evaluate(id=>a.editor.sel.arrows.has(id),id));
    }
    await p.locator('.condition-open').click();await dlg.waitFor();
  }
  const read=()=>p.evaluate(async()=>{
    const {readParts}=await import('./js/condition-parts.js');
    const d=a.doc,steps={};
    for(const t of d.texts.values())if(t.arrowAnchor){
      const {id,side}=t.arrowAnchor;
      (steps[id]??={})[side]=readParts(t);
    }
    return {steps,model:d.toJSON(),undo:a.history.undoStack.length,ids:d.fragments().map(m=>io.identifiers(d,m).smiles)};
  });
  const fill=async values=>{for(const [k,v]of Object.entries(values))await field(k).fill(v);};
  async function commit(enter=false){
    if(enter)await p.keyboard.press('Enter');else await ok.click();
    await dlg.waitFor({state:'detached'});await key('Escape');
    return read();
  }
  async function history(before,after){
    assert.equal(after.undo,before.undo+1);assert.deepEqual(after.ids,before.ids);
    assert.deepEqual(after.model.bonds,before.model.bonds);
    await key('Control+z');assert.deepEqual(await read(),before);
    await key('Control+y');assert.deepEqual(await read(),after);
  }
  async function save(svg=false){
    if(svg){await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
    const w=p.waitForEvent('download');
    if(svg)await p.locator('.dialog .dfoot .primary').click();else await key('Control+Shift+s');
    const data=await fs.readFile(await(await w).path());await frame();
    return data;
  }
  async function roundtrip(after){
    const file=await save(),image=await save(true);
    await closeSavedTab();await load({name:'scheme.chemdoc',buffer:file,mimeType:'application/octet-stream'});
    assert.deepEqual((await read()).model,after.model);
    assert((await save(true)).equals(image));
  }
  const stepwise=path.resolve(__dirname,'../examples/stepwise.chemdoc');
  const long='4-Dimethylaminopyridine (10 mol%)';
  await load(stepwise);
  const initial=await read();
  await edit(29,30);await field('above-reagent').fill(long);await frame();
  assert.equal(await dlg.locator('.condition-pages span').textContent(),'2 / 2');
  assert.match(await dlg.locator('.condition-policy [role=status]').innerText(),/重叠/);
  await dlg.getByRole('button',{name:'上一步'}).click();
  assert.doesNotMatch(await dlg.locator('.condition-policy [role=status]').innerText(),/重叠/);
  await dlg.getByRole('button',{name:'下一步'}).click();
  assert.match(await dlg.locator('.condition-policy [role=status]').innerText(),/重叠/);
  await arrange.check();await frame();
  assert.match(await dlg.locator('.condition-pages span').textContent(),/cm/);
  const pane=dlg.locator('.xprev'),image=pane.locator('img');
  await image.evaluate(el=>el.decode());
  const compact=await image.boundingBox();
  await image.click();await frame();
  assert((await image.boundingBox()).height>compact.height);
  await key('Enter');assert(await dlg.isVisible());
  assert.equal((await image.boundingBox()).height,compact.height);
  assert.deepEqual(await read(),initial);
  await field('below-solvent').click();
  await p.keyboard.type('EtOH');await key('Escape');
  await edit(30);await field('above-reagent').fill(long);
  assert(!await arrange.isVisible());
  assert.match(await dlg.locator('.xprev + [role=status]').innerText(),/重叠/);
  await key('Escape');await edit(29);
  assert(!await arrange.isVisible());assert.deepEqual(await read(),initial);

  // Enter in the template search used to commit the whole drawing.
  await fill({'above-reagent':'A','above-catalyst':'H+','above-note':'I','below-solvent':'EtOH',
    'below-temperature':'50','below-time':'2','below-yield':'72'});
  const storage=()=>p.evaluate(()=>localStorage.getItem('opendraw.conditionTemplates.1'));
  await library.locator('summary').click();await library.locator('input').fill('Series A');
  await key('Enter');assert(await dlg.isVisible());assert.equal(await storage(),null);assert.deepEqual(await read(),initial);
  await library.getByRole('button',{name:'保存模板'}).click();
  const saved=await storage();
  assert.deepEqual(JSON.parse(saved),[{name:'Series A',fields:['A','H+','EtOH','50','2']}]);
  await commit();await edit(30);
  await fill({'above-note':'II','below-temperature':'95','below-yield':'86'});
  const before=await commit();
  await edit(29,30);
  await library.locator('summary').click();await library.getByRole('button',{name:'套用模板'}).click();
  assert.equal(await field('below-time').inputValue(),'2');
  assert.equal(await field('below-yield').count(),0);
  await key('Escape');assert.deepEqual(await read(),before);
  await edit(29,30);await dlg.locator('.condition-reuse').click();
  assert.equal(await field('below-time').inputValue(),'2 h');
  assert.equal(await field('below-solvent').inputValue(),'EtOH');
  assert.equal(await storage(),saved);
  await arrange.check();await field('below-time').click();await p.keyboard.press('Control+a');
  // Apply before any deferred whole-route preview is required to finish.
  await p.keyboard.type('1.25');const after=await commit(true);
  assert.deepEqual(after.steps[29],before.steps[29]);
  assert.deepEqual(after.steps[30],{above:{reagent:'A',catalyst:'H+',note:'II'},
    below:{solvent:'EtOH',temperature:'95 °C',time:'1.25 h',yield:'86%'}});
  await history(before,after);await roundtrip(after);

  // A long caption over the second carbonyl must fit between its reactants
  // and products. A wrapped route stays editable when it is reopened.
  await load(stepwise);const series=await read();
  await edit(29,30);await field('above-reagent').fill(long);await arrange.check();
  const clean=await commit();
  for(const r of clean.model.arrows)assert(Math.hypot(r.x1-r.x2,r.y1-r.y2)>158);
  assert(clean.model.arrows[1].y1>clean.model.arrows[0].y1);
  assert(clean.model.arrows.every(r=>r.x2>r.x1));
  const [first,second]=clean.model.arrows;
  const near=(o,r)=>Math.abs(o.y-r.y1)<clean.model.style.bondLength;
  const atom=id=>clean.model.atoms.find(a=>a.id===id);
  // Ethanol is carried from step 1, while acetic acid is charged in
  // step 2. Its neighbouring plus belongs on the second row too.
  for(const id of [5,6,7])assert(near(atom(id),first)&&atom(id).x>first.x2);
  for(const id of [10,11,12,13])assert(near(atom(id),second)&&atom(id).x<second.x1);
  const plus=clean.model.texts.find(t=>t.id===32);
  assert(near(plus,second)&&plus.x<atom(10).x);
  for(const name of ['measurements','routePlans'])assert.deepEqual(clean.model[name],series.model[name]);
  await history(series,clean);await roundtrip(clean);

  await load(path.resolve(__dirname,'../examples/reaction-worksheet.chemdoc'));
  const data=await read();await edit(27);await field('above-reagent').fill(long);
  await arrange.check();await field('below-time').click();await p.keyboard.press('Control+a');
  await p.keyboard.type('47 min');const one=await commit();
  assert.equal(one.steps[27].below.time,'47 min');
  assert.equal(one.steps[27].below.yield,data.steps[27].below.yield);
  assert.deepEqual(one.model.measurements,data.model.measurements);
  assert.deepEqual(one.model.arrows[0].rxn,data.model.arrows[0].rxn);
  await history(data,one);await roundtrip(one);
  // Layout-only edits cannot drop an existing link to the worksheet.
  await load(path.resolve(__dirname,'../examples/reaction-worksheet.chemdoc'));
  await edit(27);await dlg.locator('.condition-use').click();
  const linked=await commit();assert.equal(linked.model.yieldLinks[0].value,'85.1%');
  await edit(27);await field('above-reagent').fill(long);
  const unaligned=await commit();
  assert.deepEqual(unaligned.model.yieldLinks,linked.model.yieldLinks);
  await edit(27);await arrange.check();assert(await ok.isEnabled());
  const aligned=await commit();
  assert.deepEqual(aligned.steps,unaligned.steps);
  assert.deepEqual(aligned.model.yieldLinks,linked.model.yieldLinks);
  assert.deepEqual(aligned.model.measurements,linked.model.measurements);
  assert.notDeepEqual(aligned.model.arrows,unaligned.model.arrows);
  await history(unaligned,aligned);await roundtrip(aligned);
  await edit(27);await arrange.check();assert(await ok.isDisabled());await key('Escape');

  // A pre-existing obstruction is reported even without any new typing.
  // A layout-only apply must preserve every field and remain undoable.
  await load(stepwise);await edit(29,30);await field('above-reagent').fill(long);
  const raw=await commit();await edit(29,30);
  assert.match(await dlg.locator('.condition-policy [role=status]').innerText(),/重叠/);
  await arrange.check();assert(await ok.isEnabled());
  const corrected=await commit();
  assert.deepEqual(corrected.steps,raw.steps);assert.deepEqual(corrected.model,clean.model);
  await history(raw,corrected);
  console.log('Condition preview, template search, batching, protected fields, immediate actions, layout, history, native file and SVG passed.');
},{width:1380,height:880}).catch(e=>{console.error(e);process.exitCode=1;});
