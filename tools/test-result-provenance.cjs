// Reconfirming an experimental record cannot validate a different geometry.
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
require('./browser-local.cjs')(async({p,frame})=>{
  await p.evaluate(async()=>{
    const {newRecord}=await import('./js/compound-records.js');
    const {appendCalculation}=await import('./js/calculation-records.js');
    window.fmt=await import('./js/native-file.js');
    window.desk=await import('./js/series-data.js');
    const {atoms}=io.addMolToDoc(a.doc,io.smilesToMol('O'));
    const r=newRecord(a.doc,atoms,'A01');
    r.name='Synthetic record';
    appendCalculation(r,{engine:'ORCA',geometry:'final',charge:0,multiplicity:1,
      centres:[['O',0,0,0],['H',.964,0,0],['H',-.24,.92,0]],frontiers:[[5,-8.1,1.2]],digest:'b'.repeat(64),label:'Original'});
    a.doc.notebook=[r];a.doc.touch();a.editor.fit();a.ui.refresh();
    window.openBook=()=>a.ui.menuActions().find(i=>i.cmd==='book').run();
  });
  const read=()=>p.evaluate(()=>JSON.parse(fmt.nativeText(a.doc,D.fromJSON)));
  const original=await read();
  assert.equal(original.minimumReader,'1.0.44.2201');
  assert.equal(await p.evaluate(()=>desk.computedLevels({rec:a.doc.notebook[0]}).length),1);
  await p.evaluate(()=>{a.doc.atoms.values().next().value.el='S';a.doc.touch();a.ui.refresh();openBook();});
  const stale=await read();const d=p.locator('.dialog:has(.notebook)');
  assert.match(await d.innerText(),/原计算记录仅供核对/);
  await d.getByText('已核对，重新关联',{exact:true}).click();
  await d.locator('[data-tab="calculations"]').click();
  assert.match(await d.locator('.qc-info').innerText(),/此计算属于原结构/);
  assert.equal(await d.locator('.qc-levels').count(),0);
  assert(!await d.locator('.qc-deck select').first().isVisible());
  const download=p.waitForEvent('download');await d.getByText('导出原始记录',{exact:true}).click();
  const tsv=await fs.readFile(await (await download).path(),'utf8');
  assert(tsv.includes('Previous structure only')&&tsv.includes('-8.1')&&tsv.includes('b'.repeat(64)));
  await d.locator('.dfoot .primary').click();await frame();
  const after=await read(),rec=after.drawing.notebook[0];
  assert.equal(after.minimumReader,'2.0.0.2301');assert(after.requires.includes('archivedCalculations'));
  assert.equal(rec.calculations[0].archivedFrom,original.drawing.notebook[0].stamp);
  assert.equal(rec.name,'Synthetic record');
  assert.deepEqual(rec.calculations[0].centres,original.drawing.notebook[0].calculations[0].centres);
  const boundary=await p.evaluate(raw=>{
    const back=D.fromJSON(fmt.parseDrawingText(JSON.stringify(raw)));
    const blocked=x=>{try{D.fromJSON(x);return false;}catch{return true;}};
    const bad=structuredClone(raw);delete bad.minimumReader;
    return [desk.computedLevels({rec:back.notebook[0]}).length,blocked(bad),
      blocked({...raw,minimumReader:'1.0.44.2201'}),blocked({...raw,requires:raw.requires.filter(k=>k!=='archivedCalculations')})];
  },after);
  assert.deepEqual(boundary,[0,true,true,true]);
  await p.evaluate(()=>a.history.undo());assert.deepEqual(await read(),stale);
  await p.evaluate(()=>a.history.redo());assert.deepEqual(await read(),after);
  // First visit to an archived result and a return from another charge state
  // must both import XYZ against the newly linked target, never hidden fields.
  await p.evaluate(()=>{openBook();});await d.locator('[data-tab="calculations"]').click();
  const pane=d.locator('.qc-lab');
  const field=name=>pane.getByLabel(name,{exact:true});
  const charge=field('总电荷'),multiplicity=field('自旋多重度');
  const values=()=>Promise.all([charge.inputValue(),multiplicity.inputValue()]);
  const resources=title=>Promise.all([field('CPU 核数').inputValue(),field(title).inputValue()]);
  assert.deepEqual(await values(),['0','1']);
  const importSulfur=async()=>{
    const xyz='3\nSynthetic H2S\nS 0 0 0\nH 1.336 0 0\nH -0.05 1.335 0\n';
    await pane.locator('input[type=file]').setInputFiles({name:'current.xyz',mimeType:'text/plain',buffer:Buffer.from(xyz)});
    await pane.getByText('添加到档案',{exact:true}).waitFor();await frame();
    assert.deepEqual(await values(),['0','1']);
  };
  await importSulfur();
  assert.equal(await field('格式').inputValue(),'gjf');
  const total='总内存 (MB)',perWorker='每进程内存 (MB)';
  await pane.locator('.qc-deck summary').click();
  assert.deepEqual(await resources(total),['','']);
  await field('CPU 核数').fill('4');await field(total).fill('4096');
  await field('格式').selectOption('inp');
  assert.deepEqual(await resources(perWorker),['','']);
  await field('CPU 核数').fill('7');await field(perWorker).fill('512');
  await field('格式').selectOption('gjf');
  assert.deepEqual(await resources(total),['4','4096']);
  await field('格式').selectOption('inp');
  assert.deepEqual(await resources(perWorker),['7','512']);
  await field('任务').selectOption('td');await field('激发态数').fill('27');
  assert.deepEqual(await values(),['0','1']);
  await charge.fill('1');await multiplicity.fill('2');
  assert.deepEqual(await values(),['1','2']);
  await pane.locator('select.qc-pick').selectOption('0');await frame();
  assert.deepEqual(await values(),['0','1']);assert(!await charge.isVisible());assert(!await multiplicity.isVisible());
  await importSulfur();
  assert.equal(await field('格式').inputValue(),'inp');
  await pane.getByText('添加到档案',{exact:true}).click();await frame();
  await d.locator('.dfoot .primary').click();await frame();
  const saved=(await read()).drawing.notebook[0].calculations;
  assert.deepEqual(saved[0],rec.calculations[0]);
  assert.equal(saved[1].engine,'XYZ');assert.equal(saved[1].centres[0][0],'S');
  assert.deepEqual([saved[1].charge,saved[1].multiplicity,saved[1].archivedFrom],[0,1,undefined]);
  for(const key of ['memoryMB','nproc','task','states','analysis'])assert(!Object.hasOwn(saved[1],key));
  console.log('Re-linked structure imports XYZ from its own charge and spin; historical data retained.');
  console.log('Changed-structure archive, original-data export, no stale levels, older header rejection, readback, undo/redo passed.');
});
