const assert=require('node:assert/strict'),path=require('node:path');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(async()=>{
    const d=a.doc;
    const ids=io.addMolToDoc(d,io.smilesToMol('CCCCCCCCO')).atoms;
    for(const id of ids){
      const atom=d.atoms.get(id),{x,y}=atom;
      atom.x=-y*.7;atom.y=x*.62;
    }
    d.touch();
    const other=io.addMolToDoc(d,io.smilesToMol('CCCCCCCC=O'),{center:{x:184,y:0}});
    const r=d.addArrow(30,0,110,0);
    d.addText(70,-19,'DMP',{align:'center',arrowAnchor:{id:r.id,side:'above'}});
    d.addText(70,8,'CH2Cl2',{align:'center',arrowAnchor:{id:r.id,side:'below'}});
    a.editor.requestRender();a.editor.fit();a.ui.refresh();
    await a.generateNames('zh',ids);await a.generateNames('en',ids);
    a.editor.clearSelection();a.editor.sel.atoms.add(ids[2]);a.editor.selectionChanged();
    window.ids=ids;
    window.neighbours=()=>[...other.atoms.map(id=>a.doc.atoms.get(id)),
      ...a.doc.arrows.values(),...[...a.doc.texts.values()].filter(t=>!t.gen)];
    window.bounds=async()=>{
      const d=a.doc,scene=(await import('./js/render.js')).buildScene(d);
      const {atomsBox,arrowBox}=await import('./js/arrange.js');
      const {nameStale}=await import('./js/identity.js');
      const names=[...d.texts.values()].filter(t=>t.gen).map(t=>({
        name:t.text,box:scene.textGeom.get(t.id).box,stale:nameStale(d,t),src:t.gen}));
      return {body:atomsBox(d,scene,ids),arrow:arrowBox(d,scene,r.id),names};
    };
    a.editor.fit();
  });
  const state=()=>p.evaluate(async()=>({doc:a.doc.toJSON(),mark:a.history.position(),
    fixed:neighbours(),...await bounds()}));
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const before=await state();
  assert.equal(before.names.length,2);
  await press('Control+Shift+k');
  const after=await state();
  assert.notDeepEqual(before.doc.atoms,after.doc.atoms);
  assert.deepEqual(after.fixed,before.fixed);
  assert.deepEqual(after.names.map(n=>n.src),before.names.map(n=>n.src));
  assert(after.body.x2<after.arrow.x1-3);
  let bottom=after.body.y2;
  for(const n of after.names.sort((a,b)=>a.box.y1-b.box.y1)){
    assert(!n.stale,n.stale);
    assert(Math.abs(n.box.x1+n.box.x2-after.body.x1-after.body.x2)<.01);
    assert(n.box.y1>=bottom+2);bottom=n.box.y2;
  }
  await press('Control+Shift+k');
  assert.equal((await state()).mark,after.mark);
  await press('Control+z');
  assert.deepEqual((await state()).doc,before.doc);
  await press('Control+y');
  assert.deepEqual((await state()).doc,after.doc);
  await p.evaluate(()=>{a.editor.clearSelection();a.editor.fit();a.ui.refresh();});
  await frame();
  await p.getByText('结构',{exact:true}).first().click();
  await p.locator('#popups .mi-label').getByText('整理结构',{exact:true}).first().click();
  await frame();
  assert.deepEqual((await state()).names,after.names);
  if(process.env.QA_DIR)await p.screenshot({path:path.join(process.env.QA_DIR,'cleanup-canvas.png'),scale:'css'});
  console.log('PASS • selected fragment, arrow and condition clearance, bilingual names, undo/redo and menu');
});
