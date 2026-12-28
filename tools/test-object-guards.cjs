const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const snap=async()=>p.evaluate(async()=>(await import('./js/native-file.js')).nativeText(a.doc,D.fromJSON));
  const shot=async k=>{if(proof)await p.screenshot({path:path.join(proof,'guards-'+k+'.png')});};
  const pick=async(i,extra=false)=>{
    await p.evaluate(({i,extra})=>{
      const e=a.editor,d=a.doc;
      e.setTool(a.selectTool());e.clearSelection();
      if(i!==null)e.selectFragment(d.fragments()[i][0]);
      if(extra){
        e.sel.arrows.add([...d.arrows.keys()][0]);e.sel.texts.add([...d.texts.keys()][0]);
      }
      e.selectionChanged();
    },{i,extra});await frame();
  };
  const command=async name=>{
    await p.evaluate(label=>{
      const item=a.ui.menuDefs().find(m=>m.label==='对象').items.find(m=>m.label==='锁定与隔离').sub.find(m=>m.label===label);
      if(!item||item.disabled)throw Error(label);
      item.run();
    },name);await frame();
  };
  const open=async Text=>{assert(await p.evaluate(Text=>a.loadFileData({Name:'guards.chemdoc',Text}),Text));await frame();};
  await open(fs.readFileSync('examples/stepwise.chemdoc','utf8'));await pick(0,true);
  await command('锁定选区');
  const locked=await snap();
  const rules=JSON.parse(locked).drawing.editRules;
  assert.equal(rules.locks.atoms.length,2);assert.equal(rules.locks.arrows.length,1);
  await p.keyboard.press('Delete');await frame();
  assert.deepEqual(JSON.parse(await snap()),JSON.parse(locked));
  await open(locked);
  await pick(1);await command('隔离选区');await shot('isolate');
  assert.equal(await p.locator('#sbCounts button').count(),1);
  await p.keyboard.press('Control+a');await frame();
  assert.deepEqual(await p.evaluate(()=>[a.editor.selectedAtomIds().size,a.editor.sel.arrows.size,a.editor.sel.texts.size]),[1,0,0]);
  assert(await p.evaluate(()=>{const at=a.doc.atoms.values().next().value;return !a.editor.hitTest(at);}));
  await command('显示全部对象');
  await pick(2);await command('隐藏选区');
  assert(await p.evaluate(()=>!a.editor.hitTest(a.doc.atoms.get(a.doc.fragments()[2][0]))));
  assert.deepEqual(JSON.parse(await snap()),JSON.parse(locked));
  await p.locator('#sbCounts button').click();await frame();
  await command('全部解锁');
  assert.equal(await p.evaluate(()=>a.doc.editRules),null);
  await p.evaluate(()=>{a.history.run(()=>io.addMolToDoc(a.doc,io.smilesToMol('Cc1ccc2ccccc2c1'),{center:{x:0,y:140}}));
    const ed=a.editor;ed.clearSelection(false);ed.sel.atoms.add(a.doc.fragments().at(-1)[1]);ed.selectionChanged();
  });
  await command('固定环系');assert.equal(await p.evaluate(()=>a.doc.editRules.pins.length),10);
  await command('解除全部固定');
  await command('固定键角');assert.equal(await p.evaluate(()=>a.doc.editRules.pins.length),4);
  const raw=await snap();await open(raw);
  assert.equal(await p.evaluate(()=>a.doc.editRules.pins.length),4);
  assert.equal(await p.evaluate(async()=>{const data=JSON.parse((await import('./js/native-file.js')).nativeText(a.doc,D.fromJSON));data.drawing.editRules.pins.push(500000);try{D.fromJSON(data);return true;}catch{return false;}}),false);
  console.log('Object guards ✓ locked atoms, arrows and text; blocked Delete; isolated whole groups, Ctrl+A, hits, restored, hid, unlocked, pinned fused ring and angle, rejected stale refs');
});
