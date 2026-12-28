// Two steps, separate notes and yields, shared conditions. Every change is
// submitted through a user action. Only the recorded drawing is read back.
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
probe(async({p,frame,closeSavedTab})=>{
  const key=async k=>{await p.keyboard.press(k);await frame();};
  const state=()=>p.evaluate(async()=>{
    const {readParts}=await import('./js/condition-parts.js');
    const fields={};
    for(const id of a.doc.arrowCaptions){
      const t=a.doc.texts.get(id),ref=t.arrowAnchor;
      fields[ref.id+'-'+ref.side]=readParts(t)||{note:t.text};
    }
    return {doc:a.doc.toJSON(),fields,undo:a.history.undoStack.length,smiles:io.identifiers(a.doc).smiles};
  });
  async function load(file,count=17){
    const epoch=await p.evaluate(()=>a.docEpoch);
    const wait=p.waitForEvent('filechooser');await key('Control+o');await(await wait).setFiles(file);
    await probe.until(p,([old,n])=>a.docEpoch!==old&&a.doc.atoms.size===n&&a.tabs.available()&&!a.history.pending,[epoch,count]);
    await key('Control+0');await key('Escape');
  }
  const pick=async(id,add=false)=>{
    const point=await p.evaluate(id=>{
      const e=a.editor,r=e.svg.getBoundingClientRect(),t=a.doc.arrows.get(id);
      const q=e.toScreen({x:(t.x1+t.x2)/2,y:(t.y1+t.y2)/2});return [q.x+r.left,q.y+r.top];
    },id);
    if(add)await p.keyboard.down('Shift');await p.mouse.click(...point);
    if(add)await p.keyboard.up('Shift');await frame();
    assert(await p.evaluate(id=>a.editor.sel.arrows.has(id),id));
  };
  const field=id=>p.locator('#condition-'+id);
  const ok=p.locator('.dialog .dfoot .primary'),popup=p.locator('.batch-conditions');
  const apply=async()=>{await ok.click();await ok.waitFor({state:'detached'});await frame();};
  const shot=async name=>{
    if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,name+'.png')});
  };
  async function file(name,svg=false){
    if(svg){await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();}
    const wait=p.waitForEvent('download');if(svg)await ok.click();else await key('Control+s');
    const buffer=await fs.readFile(await(await wait).path());await frame();
    if(process.env.QA_DIR)await fs.writeFile(path.join(process.env.QA_DIR,name),buffer);
    return {name,buffer,mimeType:'application/octet-stream'};
  }
  const both=async menu=>{
    await key('Escape');await pick(29);await pick(30,true);
    if(menu){
      await p.locator('#menubar button').getByText('结构',{exact:true}).click();
      await p.locator('#popups .mi-label').getByText('反应绘制',{exact:true}).hover();
      await p.locator('#popups .mi-label').getByText('反应条件…',{exact:true}).click();
    }else await p.locator('.condition-open').click();
    await popup.waitFor();assert(await ok.isDisabled());
    assert.equal(await field('below-yield').count(),0);
  };
  await load(path.resolve(__dirname,'../examples/stepwise.chemdoc'));
  const original=await state();
  for(const [id,note,yieldText] of [[29,'I','72'],[30,'II','86']]){
    await key('Escape');await pick(id);await p.locator('.condition-open').click();
    await field('above-note').fill(note);await field('below-yield').fill(yieldText);
    if(id===29)await field('below-temperature').fill('60');
    await apply();
  }
  const before=await state();await both(true);
  const temp=field('below-temperature'),time=field('below-time');
  assert.equal(await temp.getAttribute('placeholder'),'多个值');
  await temp.fill('25');await frame();
  assert.equal(await popup.locator('.condition-pages span').textContent(),'2 / 2');
  await time.fill('2');await field('above-catalyst').fill('H+');await frame();
  assert.equal(await popup.locator('.condition-pages span').textContent(),'1 / 2');
  const image=popup.locator('img'),first=await image.getAttribute('src');
  await popup.getByRole('button',{name:'下一步'}).click();assert.notEqual(await image.getAttribute('src'),first);
  await popup.getByRole('button',{name:'上一步'}).click();assert.equal(await image.getAttribute('src'),first);
  await shot('series-preview');
  await key('Escape');assert.deepEqual(await state(),before);
  await both(false);
  await temp.fill('25');await time.fill('2');await field('above-catalyst').fill('H+');
  await apply();await key('Escape');
  const after=await state();assert.equal(after.smiles,original.smiles);assert.equal(after.undo,before.undo+1);
  assert.deepEqual(after.fields,{
    '29-above':{catalyst:'H+',note:'I'},'30-above':{catalyst:'H+',note:'II'},
    '29-below':{temperature:'60 °C',time:'2 h',yield:'72%'},
    '30-below':{temperature:'25 °C',time:'2 h',yield:'86%'}});
  await key('Control+z');assert.deepEqual(await state(),before);
  await key('Control+y');assert.deepEqual(await state(),after);
  await both(false);await time.fill('45 min');assert(await ok.isDisabled());
  await popup.getByLabel('只填空白项').uncheck();assert(await ok.isEnabled());await apply();await key('Escape');
  const final=await state();
  for(const id of [29,30])assert.deepEqual(final.fields[id+'-below'],{...after.fields[id+'-below'],time:'45 min'});
  await key('Control+Shift+x');
  const dlg=p.locator('.dialog:has(.reaction-arrange)');
  await dlg.waitFor();await dlg.getByLabel('总宽',{exact:true}).selectOption('none');
  await dlg.getByRole('button',{name:'应用排版'}).click();await frame();await key('Escape');await key('Control+0');
  await shot('series-final');assert.deepEqual((await state()).fields,final.fields);
  const saved=await file('series-conditions.chemdoc'),svg=await file('series-conditions.svg',true);
  await closeSavedTab();await load(saved);const again=await state();
  assert.equal(again.smiles,original.smiles);assert.deepEqual(again.fields,final.fields);
  assert.deepEqual((await file('series-conditions-reopened.svg',true)).buffer,svg.buffer);
  console.log('Multi-step conditions, menu and inspector, preview, fill versus replace, per-step notes and yields, undo, layout, reopen, SVG passed.');

  // Mapped esterification with a triethylamine structure above the arrow.
  // The lower ethyl bond used to run through "EtOH, HCl" in the final SVG.
  const line='[CH3:1][C:2](=[O:3])[OH:4].[CH3:5][CH2:6][OH:7]>CCN(CC)CC>[CH3:1][C:2](=[O:3])[O:7][CH2:6][CH3:5].[OH2:4]';
  const input=(name,text)=>({name,buffer:Buffer.from(text),mimeType:'application/octet-stream'});
  const move=p.locator('.condition-spacing input'),warning=p.locator('.condition-spacing .warntext');
  const launch=async s=>{
    for(const [i,r] of s.doc.arrows.entries())await pick(r.id,!!i);
    await p.locator('.condition-open').click();await field('above-reagent').waitFor();
    assert(await p.locator('.condition-spacing').isHidden());
  };
  const fill=async()=>{
    await field('above-reagent').fill('EtOH');await field('above-catalyst').fill('HCl');
    await field('below-temperature').fill('60');await field('below-time').fill('2');await frame();
  };
  const verify=async(before,moved=true)=>{
    await apply();await key('Escape');
    const after=await state();
    assert.equal(after.undo,before.undo+1);
    assert.equal(after.smiles,before.smiles);
    assert.deepEqual(after.doc.arrows,before.doc.arrows);
    assert.deepEqual(after.doc.bonds,before.doc.bonds);
    const original=new Map(before.doc.atoms.map(t=>[t.id,t])),agents=new Set();
    for(const r of after.doc.arrows){
      const ids=new Set(r.rxn[1].map(q=>q[0])),parts=after.doc.atoms.filter(t=>ids.has(t.id));
      assert.equal(parts.length,7);
      const d=parts[0],dx=d.x-original.get(d.id).x,dy=d.y-original.get(d.id).y;
      assert.equal(Math.hypot(dx,dy)>1,moved);
      assert(Math.abs((r.x2-r.x1)*dx+(r.y2-r.y1)*dy)<1e-7);
      for(const t of parts){
        const old=original.get(t.id);
        assert(Math.hypot(t.x-old.x-dx,t.y-old.y-dy)<1e-7);
        assert.deepEqual({...t,x:old.x,y:old.y},old);agents.add(t.id);
      }
    }
    for(const t of after.doc.atoms)if(!agents.has(t.id))assert.deepEqual(t,original.get(t.id));
    await key('Control+z');assert.deepEqual(await state(),before);
    await key('Control+y');assert.deepEqual(await state(),after);
    return after;
  };
  const gaps=()=>p.evaluate(async()=>{
    const d=a.doc,s=a.editor.scene,{atomsBox}=await import('./js/arrange.js');
    const {reactionDefaults,analysisGroups}=await import('./js/stoichiometry.js');
    return [...d.arrows.values()].map(r=>{
      const t=[...d.texts.values()].find(t=>t.arrowAnchor?.id===r.id&&t.arrowAnchor.side==='above');
      const b=atomsBox(d,s,r.rxn[1].map(q=>q[0])),c=s.textGeom.get(t.id).box;
      if(!reactionDefaults(d,r,analysisGroups(d)).source)return null;
      return r.x1===r.x2?b.x1-c.x2:c.y1-b.y2;
    });
  });
  await closeSavedTab();
  await load(input('mapped.rsmi',line),21);
  const initial=await state();
  await launch(initial);await fill();assert(await move.isVisible()&&await move.isChecked());
  const preview=p.locator('.conditions-editor img'),clear=await preview.getAttribute('src');
  await move.uncheck();assert(await warning.isVisible());assert.notEqual(await preview.getAttribute('src'),clear);
  await move.check();assert(await warning.isHidden());assert.equal(await preview.getAttribute('src'),clear);
  await shot('reagent-preview');await key('Escape');assert.deepEqual(await state(),initial);
  await launch(initial);await fill();const done=await verify(initial);
  assert((await gaps())[0]>=2);
  assert.deepEqual(done.doc.texts.filter(t=>t.arrowAnchor).map(t=>t.text),['EtOH, HCl','60 °C, 2 h']);
  await launch(done);await field('below-time').fill('3');assert(await move.isHidden());await key('Escape');
  await key('Escape'); // Clear the arrow selection before exporting the whole scheme.
  const stored=await file('mapped.chemdoc'),printed=await file('mapped.svg',true);
  await closeSavedTab();await load(stored,21);assert.deepEqual((await state()).doc,done.doc);
  assert((await file('mapped-reopened.svg',true)).buffer.equals(printed.buffer));
  // Make native test inputs without writing to the live editor. Rotate the
  // whole scheme, or protect just one of the seven reagent atoms.
  const variant=async kind=>{
    const raw=await p.evaluate(async([doc,kind])=>{
      const d=D.fromJSON(doc),r=[...d.arrows.values()][0];
      if(kind==='pin')d.editRules={pins:[r.rxn[1][0][0]]};
      if(kind==='vertical') {
        for(const o of [...d.atoms.values(),...d.texts.values()])[o.x,o.y]=[-o.y,o.x];
        [r.x1,r.y1,r.x2,r.y2]=[-r.y1,r.x1,-r.y2,r.x2];
      }
      return (await import('./js/native-file.js')).nativeText(d,D.fromJSON);
    },[initial.doc,kind]);
    await load(input(kind+'.chemdoc',raw),21);
    const start=await state();await launch(start);await fill();return start;
  };
  const vertical=await variant('vertical');assert(await move.isVisible());await verify(vertical);
  assert((await gaps())[0]>=2);
  const pinned=await variant('pin');assert(await move.isHidden()&&await warning.isVisible());await verify(pinned,false);
  const optOut=await variant('manual');await move.uncheck();await verify(optOut,false);
  await load(input('pair.rsmi',line+'\n'+line),42);
  const pair=await state();await launch(pair);await fill();assert(await move.isVisible());
  await verify(pair);assert((await gaps()).every(x=>x>=2));
  console.log('Reagent clearance: mapped import, preview, cancellation, pins, opt-out, vertical, two steps, undo/redo, reopen and SVG passed.');
},{width:1280,height:800,scale:1.25,secure:true});
