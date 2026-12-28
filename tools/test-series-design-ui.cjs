const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
probe(async({p,frame})=>{
  await p.evaluate(()=>{
    const d=a.doc;
    io.addMolToDoc(d,io.smilesToMol('COc1ccc(OC)cc1'));
    a.editor.fit();a.ui.refresh();window.source=io.identifiers(d).smiles;
    a.ui.seriesCommands()[0].run();
  });
  const sites=p.locator('.graft-choice input');
  await sites.first().waitFor();assert.equal(await sites.count(),2);
  await sites.last().uncheck();await p.locator('.dfoot .primary').click();await frame();
  assert.equal(await p.evaluate(()=>io.identifiers(a.doc).smiles),'COc1ccc(F)cc1');
  await p.evaluate(()=>a.history.undo());assert(await p.evaluate(()=>source===io.identifiers(a.doc).smiles));
  await p.evaluate(()=>{
    const d=new D();io.addMolToDoc(d,io.smilesToMol('Fc1ccc(Br)cc1'));
    for(const at of d.atoms.values())if(at.el==='Br'||at.el==='F')io.applyLabel(d,at,at.el==='F'?'R1':'R2');
    d.touch();a.replaceDoc(d);a.editor.fit();a.ui.refresh();
    a.ui.seriesCommands()[1].run();
  });
  await p.locator('.series-design').waitFor();
  const tiles=p.locator('.series-design .wf-tile');
  assert.equal(await tiles.count(),6,await p.locator('.series-design').innerText());
  assert.match(await tiles.last().innerText(),/C₇H₅N/);
  const table=p.locator('.series-design textarea');
  const initial=await table.inputValue();
  await table.fill('1a H F\n1a H Cl');
  await p.locator('.series-design button').click();
  assert(await p.locator('.dfoot .primary').isDisabled());
  await table.fill(initial);await p.locator('.series-design button').click();
  await p.locator('.dfoot .primary').click();await frame();
  assert.equal(await p.evaluate(()=>a.doc.fragments().length),7);
  assert.deepEqual(await p.evaluate(()=>a.doc.notebook.map(n=>n.code)),['1a','1b','1c','1d','1e','1f']);
  await p.evaluate(()=>{a.ui.seriesCommands()[2].run();});
  await p.locator('.align-grid .wf-tile').first().waitFor();
  assert.equal(await p.locator('.align-grid .wf-tile').count(),6);
  assert.match(await p.locator('.align-grid').innerText(),/C₇H₅N/);
  if(await p.locator('.dfoot .primary').isDisabled())assert.match(await p.locator('.dialog').innerText(),/已对齐/);
  await p.keyboard.press('Escape');

  assert.deepEqual(await p.evaluate(()=>[...a.doc.texts.values()].map(t=>t.text)),['1a','1b','1c','1d','1e','1f']);
  await p.evaluate(()=>{
    const d=a.doc;
    if(!d.notebook.every(n=>d.records.get(n.seriesRecord)?.name===n.code))throw Error('Unlinked series name');
    a.history.run(()=>{d.records.get(d.notebook[0].seriesRecord).name='My compound';d.touch();});
    a.ui.seriesCommands()[4].run();
  });
  await p.locator('.code-tools input[type=text]').fill('S001');
  await p.locator('.dfoot .primary').click();await frame();
  const names=await p.evaluate(()=>a.doc.notebook.map(n=>[n.code,a.doc.records.get(a.doc.fragmentRecord(n.ids))?.name,!!n.seriesRecord]));
  assert.equal(names[0][1],'My compound');assert(!names[0][2]);
  for(const [code,name,linked] of names.slice(1)){assert.match(code,/^S00/);assert.equal(code,name);assert(linked);}
  await p.evaluate(()=>{a.history.undo();a.history.undo();a.history.undo();});
  assert.equal(await p.evaluate(()=>a.doc.fragments().length),1);
},{width:960,height:600});
