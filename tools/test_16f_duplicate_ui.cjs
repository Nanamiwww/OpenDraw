// Only use the editor's local duplicate paths. Never read or write the OS clipboard.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const probe=require('./browser-local.cjs');
const dest=process.env.QA_DIR;
if(dest)fs.mkdirSync(dest,{recursive:true});
const output=(file,data)=>{if(dest)fs.writeFileSync(path.join(dest,file),data);};
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,[x,y].join(' / '));

probe(async({p,frame})=>{
  const m=p.mouse,k=p.keyboard,area=await p.locator('.canvas-svg').boundingBox();
  const base=[area.x+area.width*.34,area.y+area.height*.43],away=()=>m.move(area.x+50,area.y+50);
  const key=async s=>{await k.press(s);await frame();};
  const tool=async s=>{await away();await key(s);};
  const blank=async()=>{
    await key('Control+n');await probe.until(p,()=>a.tabs.available()&&!a.doc.atoms.size);
  };
  const click=async pos=>{await m.click(...pos);await away();await frame();};
  const drag=async(start,end,cancel=false)=>{
    await m.move(...start);await m.down();await m.move(...end,{steps:6});await frame();
    if(cancel)await key('Escape');
    await m.up();await away();await frame();
  };
  const fit=async()=>{await tool('v');await key('Control+a');await key('Control+2');await key('Escape');};
  const menu=async(...labels)=>{
    await p.locator('#menubar button').getByText('结构',{exact:true}).click();
    for(const [i,s] of labels.entries()){
      const entry=p.locator('#popups .mi-label').getByText(s,{exact:true});
      if(i===labels.length-1)await entry.click();else await entry.hover();
    }
    await frame();
  };
  const primary=async()=>{await p.locator('.dialog .dfoot .primary').click();await frame();};
  const numbers=()=>menu('系列与聚合物设计','化合物编号…');
  const state=()=>p.evaluate(()=>{
    const d=a.doc,e=a.editor,r=e.svg.getBoundingClientRect();
    const pos=pt=>{const u=e.toScreen(pt);return [u.x+r.left,u.y+r.top];};
    const texts=[...d.texts.values()].map(t=>{
      const box=e.scene.textGeom.get(t.id).box;
      return pos({x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2});
    });
    const {atoms,bonds,texts:labels,arrows,notebook,records}=d.toJSON();
    return {doc:{atoms,bonds,texts:labels,arrows,notebook,records},texts,positions:atoms.map(pos),
      history:a.history.undoStack.length,visible:e.scene.bondGeom.size};
  });
  const seed=async(locked=false)=>{
    await blank();await tool('b');await click(base);await tool('v');await numbers();
    if(locked)await p.locator('.dialog input[aria-label="锁定编号"]').check();
    await primary();await away();
    const s=await state(),d=s.doc;
    assert.equal(d.atoms.length,6);assert.equal(d.texts.length,1);assert.equal(d.notebook.length,1);
    assert.equal(d.notebook[0].locked,locked);assert.equal(d.notebook[0].caption,d.texts[0].id);
    assert.equal(d.texts[0].text,'1a');
    return s;
  };
  const undoRedo=async(before,after)=>{
    assert.equal(after.history,before.history+1);
    await key('Control+z');assert.deepEqual((await state()).doc,before.doc);
    await key('Control+y');assert.deepEqual((await state()).doc,after.doc);
    assert.equal(after.visible,after.doc.bonds.length);
  };
  const save=async svg=>{
    if(svg){
      await key('Control+e');await p.locator('#export-format').selectOption('svg');await frame();
    }
    const event=p.waitForEvent('download');
    if(svg)await primary();else await key('Control+Shift+s');
    const file=await event;await frame();return fs.readFileSync(await file.path());
  };
  const roundTrip=async name=>{
    await fit();const before=await state(),file=await save(false),image=await save(true);
    output(name+'.chemdoc',file);output(name+'.svg',image);
    await blank();const chosen=p.waitForEvent('filechooser');await key('Control+o');
    await(await chosen).setFiles({name:name+'.chemdoc',buffer:file,mimeType:'application/octet-stream'});
    await probe.until(p,n=>a.doc.atoms.size===n&&!a.history.pending,before.doc.atoms.length);await frame();
    const after=await state();assert.deepEqual(after.doc,before.doc);
    assert.equal(after.visible,before.doc.bonds.length);assert.deepEqual(await save(true),image);
    assert.match(image.toString('utf8'),/<svg/);
    assert.doesNotMatch(image.toString('utf8'),/layer-overlay|NaN|Infinity/);
  };

  // A full duplicate should keep 1a on the original. Assigning 1b later
  // must not leave a second, detached 1a in the same location.
  const one=await seed();await fit();await key('Control+a');
  // Inspect the external extraction boundary, without invoking any clipboard API.
  const extracted=await p.evaluate(async()=>{
    const {exportScope}=await import('./js/exporter.js');
    return a.extractForCopy(exportScope(a,true)).texts.map(t=>[t.id,t.text]);
  });
  assert.deepEqual(extracted,[[one.doc.texts[0].id,'1a']]);
  await key('Control+d');const copy=await state();
  assert.equal(copy.doc.atoms.length,12);assert.equal(copy.doc.bonds.length,12);
  assert.deepEqual(copy.doc.notebook,one.doc.notebook);assert.deepEqual(copy.doc.texts,one.doc.texts);
  await undoRedo(one,copy);await fit();await numbers();
  await p.locator('.dialog').getByRole('button',{name:'重新编号',exact:true}).click();
  await primary();const two=await state();
  assert.deepEqual(two.doc.texts.map(t=>t.text),['1a','1b']);
  assert.deepEqual(two.doc.notebook.map(n=>n.caption),two.doc.texts.map(t=>t.id));
  assert.deepEqual(two.doc.notebook[0],one.doc.notebook[0]);
  assert.deepEqual(two.doc.notebook[1].ids,two.doc.atoms.slice(6).map(t=>t.id));
  await undoRedo(copy,two);await roundTrip('renumbered');

  // Click only the caption, a partial structure plus the caption, then edit
  // a managed string in place. All three must keep the user's selected text.
  const locked=await seed(true),caption=locked.texts[0];
  for(const partial of [false,true]){
    if(partial){await click(locked.positions[0]);await k.down('Shift');}
    await click(caption);if(partial)await k.up('Shift');
    await key('Control+d');const sample=await state();
    assert.equal(sample.doc.atoms.length,partial?7:6);
    assert.deepEqual(sample.doc.texts.map(t=>t.text),['1a','1a']);
    assert.deepEqual(sample.doc.notebook,locked.doc.notebook);
    await key('Control+z');await key('Escape');assert.deepEqual((await state()).doc,locked.doc);
  }
  await m.dblclick(...caption);await frame();await p.locator('.inplace-edit.text-edit').waitFor();
  await k.press('Control+a');await k.type('Manual 7');await key('Control+Enter');await key('Escape');
  await key('Control+a');await key('Control+d');const manual=await state();
  assert.deepEqual(manual.doc.texts.map(t=>t.text),['Manual 7','Manual 7']);
  assert.deepEqual(manual.doc.notebook,locked.doc.notebook);

  // A code moved above and left extends the selection frame. Cancel once,
  // then Ctrl-drag followed by Ctrl+D. Compare actual (post-snap) offsets.
  const seedDrag=await seed(true),[tx,ty]=seedDrag.texts[0];
  await drag([tx,ty],[tx-140,ty-175]);const moved=await state();
  near(moved.texts[0][0],tx-140);near(moved.texts[0][1],ty-175);
  const anchor=moved.positions[0];
  for(const cancel of [true,false]){
    await key('Control+a');await k.down('Control');
    await drag(anchor,[anchor[0]+189,anchor[1]+36],cancel);await k.up('Control');
    if(cancel)assert.deepEqual((await state()).doc,moved.doc);
  }
  const dragged=await state();assert.equal(dragged.history,moved.history+1);
  assert.equal(dragged.doc.atoms.length,12);assert.deepEqual(dragged.doc.texts,moved.doc.texts);
  await key('Control+d');const repeated=await state();
  assert.deepEqual(repeated.doc.notebook,moved.doc.notebook);
  assert.deepEqual(repeated.doc.texts,moved.doc.texts);assert.equal(repeated.doc.atoms.length,18);
  const atoms=repeated.doc.atoms;
  assert.ok(atoms[6].x-atoms[0].x>40);
  for(let i=0;i<6;i++)for(const v of ['x','y'])
    near(atoms[6+i][v]-atoms[i][v],atoms[12+i][v]-atoms[6+i][v]);
  await undoRedo(dragged,repeated);

  // The same visible characters may be a separate manual note. Preserve
  // it, and remap both sets of structured reaction conditions independently.
  const mix=await seed();
  await tool('t');await click([base[0],base[1]-140]);await k.type('1a');
  await key('Control+Enter');await key('Escape');await tool('a');
  await drag([base[0]+100,base[1]],[base[0]+260,base[1]]);
  await tool('v');await click([base[0]+180,base[1]]);
  await menu('反应绘制','反应条件…');
  for(const [id,s] of Object.entries({'above-reagent':'H2SO4','below-solvent':'EtOH',
    'below-temperature':'60','below-yield':'85'}))await p.locator('#condition-'+id).fill(s);
  await primary();await key('Escape');const before=await state();
  await key('Control+a');await key('Control+d');const after=await state(),d=after.doc;
  assert.equal(d.arrows.length,2);assert.equal(d.texts.length,7);
  assert.equal(d.texts.filter(t=>t.text==='1a').length,3);
  assert.deepEqual(d.notebook,mix.doc.notebook);
  assert.deepEqual(d.texts.slice(0,before.doc.texts.length),before.doc.texts);
  const objects=[...d.atoms,...d.bonds,...d.texts,...d.arrows];
  assert.equal(new Set(objects.map(x=>x.id)).size,objects.length);
  const conditions=id=>d.texts.filter(t=>t.arrowAnchor?.id===id)
    .map(t=>[t.arrowAnchor.side,t.text,t.parts]);
  const original=conditions(d.arrows[0].id);
  assert.deepEqual(original.map(row=>row[1]),['H2SO4','EtOH, 60 °C\n85%']);
  assert.deepEqual(original.map(row=>row[0]),['above','below']);
  assert.ok(original.every(row=>Array.isArray(row[2])&&row[2].length));
  assert.deepEqual(conditions(d.arrows[1].id),original);
  await undoRedo(before,after);await roundTrip('conditions');
  console.log('OK: local duplicate, renumber, text and partial selection, edited labels, Ctrl-drag, repeat, cancellation, mixed arrows, undo/redo and two file/SVG round trips.');
},{width:1440,height:900,scale:1.25,secure:true}).catch(e=>{console.error(e);process.exitCode=1;});
