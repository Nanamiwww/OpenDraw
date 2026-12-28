const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const proof=process.env.OD_GUIDE_PROOF;
require('./browser-local.cjs')(async({p,frame})=>{
  const input=await fs.readFile('examples/ndi-series.chemdoc','utf8');
  const openFile=async text=>{assert.ok(await p.evaluate(t=>a.loadFileData({Name:'series.chemdoc',Text:t}),text));await frame();};
  const dlg=p.locator('.desk-window'),body=dlg.locator('.series-desk');
  const snap=async key=>{await frame();if(proof)await dlg.screenshot({path:path.join(proof,'desk-'+key+'.png'),scale:'css'});};
  const begin=async()=>{
    await p.locator('#menubar button').getByText('分析',{exact:true}).click();
    await p.locator('#popups .mi-label').getByText('系列工作台…',{exact:true}).click();
    await dlg.waitFor();await frame();
  };
  const tab=async n=>{await dlg.locator('[data-tab='+n+']').click();await frame();};
  const end=async()=>{await dlg.getByRole('button',{name:'关闭',exact:true}).click();await dlg.waitFor({state:'hidden'});};
  const results=async()=>{
    await p.waitForFunction(()=>document.querySelector('.desk-overview .desk-mol')||document.querySelector('.desk-warning')?.textContent);
    assert.equal(await body.locator('.desk-warning').textContent(),'');
  };
  const download=async name=>{
    const pending=p.waitForEvent('download',{timeout:14000});
    await dlg.locator('.desk-export').click();
    const f=await pending;assert.match(f.suggestedFilename(),/\.zip$/);
    if(proof)await f.saveAs(path.join(proof,'desk-'+name+'.zip'));
    const bytes=await fs.readFile(await f.path());await frame();
    assert.ok(bytes.length>2000);assert.equal(bytes.readUInt32LE(),0x04034b50);
    return bytes.toString('utf8');
  };
  await openFile(input);
  await begin();await results();await snap('overview');
  assert.equal(await dlg.locator('.desk-mol').count(),3);
  assert.match(await body.innerText(),/294\.0641/);
  await tab('names');assert.match(await body.innerText(),/2-ethyl-7-methyl/);
  await tab('properties');assert.match(await body.innerText(),/1\.29/);
  const properties=body.locator('.desk-properties');
  assert.match(await properties.locator('.note').innerText(),/RDKit.*OpenDraw AQ1.*pKₐ.*log S.*实测/);
  const header=label=>properties.getByRole('columnheader',{name:label,exact:true});
  for(const name of ['cLogP','TPSA (Å²)','HBD','HBA'])assert.match(await header(name).getAttribute('title'),/RDKit/);
  for(const name of ['pKₐ (HA)','pKₐ (BH⁺)','log S'])assert.match(await header(name).getAttribute('title'),/OpenDraw AQ1/);
  assert.match(await header('log S').getAttribute('title'),/mol L⁻¹/);
  assert.equal(await header('分子式').getAttribute('title'),null);
  await tab('levels');
  const levels=body.locator('.desk-levels'),gap=levels.getByRole('columnheader',{name:'Δε (eV)',exact:true});
  assert.match(await gap.getAttribute('title'),/轨道能级差.*总能量差.*光学带隙/);
  assert.equal(await levels.locator('.note').innerText(),await gap.getAttribute('title'));
  assert.doesNotMatch(await levels.innerText(),/ΔE \(eV\)|OpenDraw AQ1/);
  console.log('Series desk descriptor origins, screening note and orbital gap label passed.');
  await tab('ions');assert.equal(await body.locator('tbody tr').count(),15);
  assert.doesNotMatch(await body.locator('.desk-ions').innerText(),/OpenDraw AQ1|轨道能级差/);
  assert.match(await body.innerText(),/295\.0713/);
  await tab('figures');await snap('figures');
  const plain=await download('figures');
  assert.match(plain,/Series-01\.svg/);assert.doesNotMatch(plain,/SI-en\.docx|private/);
  await tab('overview');await body.getByRole('button',{name:'衍生',exact:true}).nth(1).click();
  await body.locator('.desk-preview article').first().waitFor();
  const cells=body.locator('tbody input');
  assert.equal(await cells.nth(1).inputValue(),'Me');assert.equal(await cells.nth(2).inputValue(),'Et');
  await cells.first().fill('NDI-02');
  assert.match(await body.locator('.desk-warning').innerText(),/重复/);
  await cells.first().fill('NDI-04');await cells.nth(1).fill('nPr');
  await body.locator('.desk-preview article[data-code="NDI-04"]').waitFor();
  assert.match(await body.innerText(),/C₁₉H₁₆N₂O₄/);
  await snap('derived');await dlg.getByRole('button',{name:'插入',exact:true}).click();
  await results();assert.equal(await dlg.locator('.desk-mol').count(),4);
  await end();
  const fields=await p.evaluate(async()=>{
    const {emptyFields,BATCH_FIELDS,OPTICAL_FIELDS}=await import('./js/notebook-data.js');
    const before=a.doc.notebook.map(n=>n.batches.length);
    a.history.run(()=>{
      for(const [i,n] of a.doc.notebook.entries()){
        const batch='Demo-'+(i+1);
        n.optical.push({...emptyFields(OPTICAL_FIELDS),batch,medium:'THF',absorption:String(364+i*3),emission:String(402+i*5),
          quantum:String(35+i*7),source:'private-optical-file'});
        if(i===0){
          n.batches.push({...emptyFields(BATCH_FIELDS),batch,appearance:'Solid',amount:'48',unit:'mg',yield:'73',found:'295.0715',
            ion:'[M + H]+',frequency:'600',solvent:'CDCl3',proton:'8.75 (s, 4H), 3.57 (s, 6H)',carbonMHz:'151',
            carbon:'162.0, 130.9',notes:'private-note',procedure:'experiment <demo> & run.',source:'private-source',ionSource:'ESI'},
            {...emptyFields(BATCH_FIELDS),batch:'Control',unit:'mg',yield:'81'});
          n.spectra.push({name:'private-file',medium:'THF',batch,kind:'em',xy:[350,0,402,1,460,0],digest:''});
        }
      }
      a.doc.touch();
    });
    a.editor.clearSelection();a.ui.refresh();
    return before;
  });
  assert.deepEqual(fields,[0,0,0,0]);
  await begin();await results();
  await body.locator('.desk-code').first().click();
  await body.locator('.desk-rename').fill('NDI-11');await p.keyboard.press('Enter');await frame();
  assert.ok(await p.evaluate(()=>a.doc.atomBox(a.doc.notebook[3].ids).y1>a.doc.atomBox(a.doc.notebook[0].ids).y2));
  assert.equal(await p.evaluate(()=>a.doc.notebook[0].code),'NDI-11');
  await tab('photo');await snap('optical');
  assert.match(await body.locator('.desk-chart').textContent(),/NDI-11/);
  const plotted=await download('plot');assert.match(plotted,/Quantum-yield\.svg/);
  assert.doesNotMatch(plotted,/private-|NDI-01/);
  assert.equal(await body.locator('[data-tab=si]').count(),0);
  assert.doesNotMatch(plotted,/NDI-11-S1\.tsv|\.docx|experiment <demo>/);
  await body.locator('[data-setting=traces]').check();
  const traces=await download('traces');
  assert.match(traces,/NDI-11-S1\.tsv/);
  assert.doesNotMatch(traces,/private-|\.docx|experiment <demo>/);
  await tab('overview');
  for(const cb of (await body.locator('tbody input[type=checkbox]').all()).slice(1))await cb.uncheck();
  await tab('photo');
  assert.equal(await body.locator('[data-setting=traces]').isChecked(),false);
  const single=await download('single');assert.doesNotMatch(single,/NDI-03|private-|NDI-11-S1\.tsv|\.docx/);
  await end();
  const saved=p.waitForEvent('download');await p.keyboard.press('Control+s');
  const raw=await fs.readFile(await (await saved).path(),'utf8');
  assert.match(raw,/seriesDesign/);
  await openFile(raw);await begin();await results();
  assert.match(await body.innerText(),/NDI-04/);assert.match(await body.innerText(),/NDI-11/);
  await end();
  console.log('Analysis menu, NDI data, derivative, design readback, archive links, 4 ZIP downloads, trace opt-in, privacy OK.');
  // Synthetic frontier pair in eV. Keep the displayed gap tied to the
  // recorded levels and leave the archived values intact.
  const original=await p.evaluate(async()=>{
    const {newRecord}=await import('./js/compound-records.js');
    const {appendCalculation}=await import('./js/calculation-records.js');
    const doc=new D(),{atoms}=io.addMolToDoc(doc,io.smilesToMol('O'));
    const record=newRecord(doc,atoms,'H2O');
    appendCalculation(record,{engine:'ORCA',geometry:'final',charge:0,multiplicity:1,
      centres:[['O',0,0,0],['H',.964,0,0],['H',-.24,.92,0]],frontiers:[[5,-8.1,1.2]],
      digest:'b'.repeat(64),label:'Synthetic'});
    doc.notebook=[record];doc.touch();a.replaceDoc(doc);a.ui.refresh();
    return record.calculations;
  });
  await begin();await results();await tab('levels');
  assert.deepEqual((await levels.locator('tbody td').allTextContents()).slice(-3),['−8.10','1.20','9.30']);
  await end();
  assert.deepEqual(await p.evaluate(()=>a.doc.notebook[0].calculations),original);
  console.log('Synthetic H2O orbital gap in eV and unchanged source record passed.');
}).catch(e=>{console.error(e);process.exitCode=1;});
