// The route layout dialog, the status bar warning that opens it, and Ctrl+arrow.
const assert=require('node:assert/strict'),path=require('node:path');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const press=async key=>{await p.keyboard.press(key);await frame();};
  const state=()=>p.evaluate(()=>({json:JSON.parse(JSON.stringify(a.doc.toJSON())),mark:a.history.position()}));
  const pic=async name=>{if(proof)await p.screenshot({path:path.join(proof,name+'.png'),animations:'disabled'});};
  const route=()=>p.evaluate(()=>{
    const d=a.doc,M=[['O=C(O)c1ccccc1',0,'1'],['COC(=O)c1ccccc1',150,'2'],['OCc1ccccc1',290,'3 (92%)'],['O=Cc1ccccc1',430,'4'],['OC(C=C)c1ccccc1',585,'5'],['CC(=O)OC(C=C)c1ccccc1',760,'6'],['CC(=O)OC(CCO)c1ccccc1',960,'7']];
    const A=[[40,100,'MeOH, H2SO4','reflux, 12 h'],[200,250,'LiAlH4 (1.5 equiv), THF, 0 °C to rt, 4 h'],[330,390,'PCC','CH2Cl2, rt'],[470,530,'CH2=CHMgBr','THF, −78 °C'],[640,700,'Ac2O, pyridine, DMAP (10 mol%), CH2Cl2, 0 °C to rt, 3 h, 95%'],[830,890,'1) 9-BBN, THF; 2) H2O2, NaOH']];
    a.history.run(()=>{
      for(const [s,x,l] of M){const {atoms}=io.addMolToDoc(d,io.smilesToMol(s),{center:{x,y:x%7}});d.addText(x,d.atomBox(atoms).y2+8,l,{align:'center'});}
      for(const [x1,x2,...c] of A){const r=d.addArrow(x1,0,x2,0);c.forEach((s,i)=>d.addText(0,0,s,{align:'center',lineHeight:1.32,arrowAnchor:{id:r.id,side:i?'below':'above'}}));}
      d.touch();
    });
    a.editor.fit();a.ui.refresh();a.editor.svg.focus();
  });
  const dlg=p.locator('.dialog:has(.reaction-arrange)'),size=dlg.locator('.grid-size'),apply=dlg.getByRole('button',{name:'应用排版'});
  const open=async()=>{await dlg.waitFor();await dlg.locator('img').evaluate(i=>i.decode());await frame();};
  const wide=()=>p.evaluate(()=>{const b=a.editor.currentScene().bbox;return (b.x2-b.x1)/72*2.54;});

  await route();
  const before=await state();
  // a drawing wider than the column says so, and the warning leads to the cure
  const over=p.locator('button.fit-wide');
  assert.match(await over.innerText(),/超出/);
  await over.click();await open();
  assert.equal(await dlg.locator('.dtitle, h2, .dhead').first().innerText().then(s=>s.trim().split('\n')[0]),'整理反应路线');
  assert.match(await dlg.locator('.grid-meta').innerText(),/6 步/);
  const width=dlg.getByLabel('总宽',{exact:true}),wrap=dlg.getByLabel('换行方式'),align=dlg.getByLabel('对齐',{exact:true}),fold=dlg.getByLabel('过长的条件折行');
  assert(await fold.isChecked());
  assert.match(await size.innerText(),/^2 行/);
  const src=()=>dlg.locator('img').getAttribute('src');
  const looks=new Set([await src()]);
  for(const v of ['end','snake','start']){await wrap.selectOption(v);await frame();looks.add(await src());}
  assert.equal(looks.size,3);
  for(const v of ['center','justify']){await align.selectOption(v);await frame();looks.add(await src());}
  await fold.uncheck();await frame();looks.add(await src());
  assert(looks.size>=5);
  await fold.check();await align.selectOption('left');
  await width.selectOption('none');await frame();
  assert.doesNotMatch(await size.innerText(),/行/);
  await width.selectOption('single');await frame();
  assert.match(await size.innerText(),/[3-7] 行/);
  await width.selectOption('own');await frame();
  const own=dlg.getByLabel('总宽 (cm)');
  await own.fill('0');await frame();assert(await apply.isDisabled());
  await own.fill('2');await frame();assert(await apply.isDisabled());
  await own.fill('3');await frame();assert.match(await size.innerText(),/超出总宽/);
  await own.fill('14');await frame();assert.doesNotMatch(await size.innerText(),/超出/);
  // previews leave the drawing alone
  assert.deepEqual(await state(),before);
  await press('Escape');assert.deepEqual(await state(),before);
  await press('Control+Shift+x');await open();await width.selectOption('double');await frame();await pic('route-preview');
  await apply.click();await frame();
  const after=await state();
  assert.notEqual(after.mark,before.mark);
  assert.deepEqual(after.json.bonds,before.json.bonds);
  const column=await p.evaluate(()=>a.doc.style.columns?.[1]??17);
  assert(await wide()<=column+.02);
  assert.equal(await p.locator('button.fit-wide').count(),0);
  const rows=new Set(after.json.arrows.map(r=>Math.round(r.y1)));assert.equal(rows.size,2);
  assert(after.json.arrows.every(r=>r.y1===r.y2&&r.x2>r.x1));
  assert(after.json.texts.some(t=>/\n/.test(t.text)));
  await pic('route-done');
  // one undo step, and arranging again changes nothing
  await press('Control+z');assert.deepEqual(await state(),before);
  await press('Control+y');assert.deepEqual(await state(),after);
  await press('Control+Shift+x');await open();await apply.click();await frame();
  assert.deepEqual((await state()).json,after.json);

  // ---- the arrow keys with Ctrl continue a reaction
  await press('Control+n');
  await p.evaluate(()=>{const d=a.doc;a.history.run(()=>io.addMolToDoc(d,io.smilesToMol('OC(=O)c1ccccc1'),{center:{x:0,y:0}}));a.editor.fit();a.ui.refresh();a.editor.svg.focus();});
  const count=()=>p.evaluate(()=>[a.doc.fragments().length,a.doc.arrows.size,a.editor.sel.atoms.size]);
  await press('Escape');const alone=await state();
  await press('Control+ArrowRight');assert.deepEqual(await state(),alone); // nothing selected
  await press('Control+a');
  for(const k of ['Right','Down','Left'])await press('Control+Arrow'+k);
  assert.deepEqual(await count(),[4,3,9]);
  const made=await state(),[r1,r2,r3]=made.json.arrows;
  assert(r1.x2>r1.x1&&r1.y1===r1.y2&&r2.y2>r2.y1&&r2.x1===r2.x2&&r3.x2<r3.x1&&r3.y1===r3.y2);
  // the new structure is selected and ready to be changed; each press is one step back
  await press('Control+z');assert.equal((await state()).json.arrows.length,2);
  await press('Control+y');assert.deepEqual((await state()).json,made.json);
  // a plain arrow key still nudges
  await press('Control+a');const x=made.json.atoms[0].x;await press('ArrowRight');
  assert((await state()).json.atoms[0].x>x);assert.equal((await state()).json.arrows.length,3);

  // another product of the same compound goes beside the first one
  await press('Control+n');
  await p.evaluate(()=>{const d=a.doc;a.history.run(()=>io.addMolToDoc(d,io.smilesToMol('OC(=O)c1ccccc1'),{center:{x:0,y:0}}));a.editor.fit();a.ui.refresh();a.editor.svg.focus();});
  for(let i=0;i<3;i++){
    await p.evaluate(()=>{a.editor.clearSelection();for(const id of a.doc.fragments()[0])a.editor.sel.atoms.add(id);a.editor.selectionChanged();});
    await press('Control+ArrowRight');
  }
  const fan=await p.evaluate(()=>({boxes:a.doc.fragments().map(f=>a.doc.atomBox(f)),arrows:[...a.doc.arrows.values()].map(r=>[r.y1,r.y2])}));
  assert.equal(fan.boxes.length,4);
  fan.boxes.forEach((b,i)=>fan.boxes.slice(i+1).forEach(c=>assert(b.x2<c.x1||c.x2<b.x1||b.y2<c.y1||c.y2<b.y1)));
  assert(fan.arrows[0][0]===fan.arrows[0][1]&&fan.arrows[1][1]>fan.arrows[1][0]&&fan.arrows[2][1]<fan.arrows[2][0]);

  // ---- reaction SMILES that follow from one another are drawn as one route
  await press('Control+n');await press('Control+i');
  await p.locator('.dialog textarea').fill('O=C(O)c1ccccc1.CO>OS(=O)(=O)O>COC(=O)c1ccccc1 reflux, 12 h\nCOC(=O)c1ccccc1>>OCc1ccccc1 LiAlH4\nOCc1ccccc1>>O=Cc1ccccc1 PCC\nO=Cc1ccccc1>>OC(C=C)c1ccccc1 vinylMgBr');
  await press('Enter');
  const linked=await state();
  assert.equal(linked.json.arrows.length,4);
  assert(linked.json.arrows.every(r=>r.rxn));
  assert(await wide()<=column+.02);
  assert.equal(await p.evaluate(()=>a.doc.fragments().length),7);
  await pic('route-linked');
  await press('Control+z');assert.equal((await state()).json.atoms.length,0);
  console.log('Route layout: the width warning, all wrapping and alignment choices, limits, preview without changes, one undo step, repeat use, Ctrl+arrow and linked reaction SMILES passed.');
});
