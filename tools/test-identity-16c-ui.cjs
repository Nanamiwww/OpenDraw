const assert=require('node:assert/strict'),fs=require('node:fs');
require('./browser-local.cjs')(async({p,frame})=>{
  const fixtures=await p.evaluate(async()=>{
    const {nativeText}=await import('./js/native-file.js');
    const {makeMol}=await import('./js/exporter.js');
    const d=new D();io.addMolToDoc(d,io.smilesToMol('C[C@H](O)C(=O)O |&1:1|'));
    const good=nativeText(d,D.fromJSON),broken=JSON.parse(good);
    broken.atoms.find(a=>a.mdlRelative).mdlRelative='2';
    const e=new D();io.addMolToDoc(e,io.smilesToMol('CCO'));
    return {good,bad:JSON.stringify(broken),normal:makeMol(e)+'> <OK>\nA\tB\t\n\n$$$$\n',sdf:makeMol(e)+'> <X>\n1\n\n'.repeat(500)+'> <OPENDRAW_OCCUPANCY>\nvariable\n\n$$$$\n'};
  });
  const f=(name,text)=>({name,mimeType:'text/plain',buffer:Buffer.from(text)});
  await p.locator('#menubar button').first().click();
  await p.getByText('本机资料库',{exact:true}).first().hover();
  await p.getByText('本机化合物库…',{exact:true}).first().click();
  const pane=p.locator('.library-pane'),btn=name=>pane.getByRole('button',{name,exact:true});
  const add=async(file,text)=>{
    await pane.locator('input[type=file]').first().setInputFiles(f(file,text));
    await p.waitForFunction(()=>!document.querySelector('.library-pane input[type=search]').disabled);
  };
  const change=async name=>{
    await btn('修改记录').click();await pane.locator('.library-change input[type=text]').fill(name);
    await btn('保存修改').click();await pane.locator('.library-results option').filter({hasText:name}).waitFor({state:'attached'});
  };
  await add('test.sdf',fixtures.sdf);
  await p.waitForFunction(()=>document.querySelector('.library-message')?.textContent.includes('test.sdf #1'));
  assert.equal(await pane.locator('.library-results option').count(),0);
  await add('sample.smi','CCO ethanol');
  await pane.locator('.library-results option').first().waitFor({state:'attached'});
  await change('|^1:2| ethanol');
  let saved=0;p.on('download',()=>saved++);
  await btn('导出 SMILES…').click();
  await pane.getByText(/CXSMILES/).first().waitFor();assert.equal(saved,0);
  await change('V2000-001');
  await add('dative.smi','[NH3]->[Cu+2] coord');
  await pane.locator('.library-results option').nth(1).waitFor({state:'attached'});
  const [dl]=await Promise.all([p.waitForEvent('download'),btn('导出 SMILES…').click()]);
  const data=fs.readFileSync(await dl.path(),'utf8');
  assert.match(data,/CCO V2000-001/);assert.match(data,/->/);
  await add('again.smi',data);
  await pane.locator('.library-results option').nth(3).waitFor({state:'attached'});
  const rows=await p.evaluate(async()=> (await import('./js/library-data.js')).listLibrary());
  for(const src of ['V2000-001','coord']){
    const pair=rows.filter(r=>r.name===src);assert.equal(pair.length,2);assert.equal(pair[0].smiles,pair[1].smiles);
  }
  const mismatched=async(name,text,read)=>{
    await pane.locator('input[type=file]').first().setInputFiles(f(name,text));
    await pane.locator('.library-format').getByRole('button',{name:read,exact:true}).click();
    await p.waitForFunction(()=>!document.querySelector('.library-pane input[type=search]').disabled);
  };
  await mismatched('skip.sdf','CCN sample','跳过');
  assert.equal(await pane.locator('.library-results option').count(),4);
  await mismatched('accepted.mol','CCN sample','按 SMILES 读取');
  await mismatched('confirmed.smi',fixtures.normal,'按 MOL / SDF 读取');
  const library=await p.evaluate(async()=> (await import('./js/library-data.js')).listLibrary());
  assert.equal(library.length,6);
  assert.equal(library.find(x=>x.source==='accepted.mol').smiles,'CCN');
  assert.equal(library.find(x=>x.source==='confirmed.smi').smiles,'CCO');
  const separated='CCO A\rCCN B\r\n# separator\rCCO |^1:2| C\n';
  await add('separated.smi',separated);
  await pane.locator('.library-results option').nth(8).waitFor({state:'attached'});
  const separatedRows=await p.evaluate(async()=> (await import('./js/library-data.js')).listLibrary());
  assert.deepEqual(separatedRows.filter(r=>r.source==='separated.smi').map(r=>[r.name,r.smiles]).sort(),
    [['A','CCO'],['B','CCN'],['C','CC[O]']]);
  await p.keyboard.press('Escape');await frame();
  const open=async (n,text)=>{
    const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.keyboard.press('Control+o')]);
    await chooser.setFiles(f(n+'.chemdoc',text));
  };
  await open('intact',fixtures.good);await p.waitForFunction(()=>a.fileName==='intact');
  await open('corrupt',fixtures.bad);await p.waitForFunction(()=>document.body.innerText.includes('此文件含有无法读取的数据'));
  assert.equal(await p.evaluate(()=>a.fileName),'intact');
  for(const guard of [false,true]){
    const bad=await p.evaluate(async({good,guard})=>{
      const {nativeText,openEnvelope}=await import('./js/native-file.js');
      const d=D.fromJSON(JSON.parse(good));
      if(guard)d.editRules={pins:[1]};
      const raw=JSON.parse(nativeText(d,D.fromJSON));
      delete openEnvelope(raw).atoms.find(a=>a.mdlRelative).mdlRelative;
      return JSON.stringify(raw);
    },{good:fixtures.good,guard});
    const name=guard?'protected-group':'missing-group';
    await open(name,bad);await p.waitForFunction(n=>document.body.innerText.includes(n+'.chemdoc'),name);
    assert.deepEqual(await p.evaluate(()=>[a.fileName,...a.doc.stereoGroupLabels().values()]),['intact','&1']);
  }
  const [dl2]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Control+Shift+s')]);
  assert.ok(JSON.parse(fs.readFileSync(await dl2.path(),'utf8')).atoms.some(a=>Number.isSafeInteger(a.mdlRelative)&&a.mdlRelative));
  const ambiguous=JSON.parse(fixtures.good);
  delete ambiguous.atoms.find(a=>a.mdlRelative).mdlRelative;
  ambiguous.checks[0].focus=[];ambiguous.checks[0].done=true;
  await open('needs-review',JSON.stringify(ambiguous));await p.waitForFunction(()=>a.fileName==='needs-review');
  assert.equal(await p.evaluate(()=>a.doc.usedChecks()[0].done),false);
  const downloadsBefore=saved;
  await p.evaluate(()=>{window.ambiguousExport=a.exportAs('smi');});
  await p.locator('.dialog').getByText(/当作绝对构型/).first().waitFor();
  await p.locator('.dialog').getByRole('button',{name:'取消',exact:true}).click();
  await p.evaluate(()=>window.ambiguousExport);assert.equal(saved,downloadsBefore);
  const mixed=fixtures.normal+fixtures.sdf+fixtures.normal;
  const choose=p.waitForEvent('filechooser');await p.keyboard.press('Control+o');
  await (await choose).setFiles(f('mixed.sdf',mixed));await p.waitForFunction(()=>a.fileName==='mixed');
  assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,[...a.doc.records.values()].map(r=>r.props)]),
    [6,[[['OK','A\tB\t']],[['OK','A\tB\t']]]]);
  await p.getByText('已导入 2 条，跳过 1 条',{exact:true}).first().waitFor();
  const asFile=async(name,text)=>{
    const [c]=await Promise.all([p.waitForEvent('filechooser'),p.keyboard.press('Control+o')]);await c.setFiles(f(name,text));
    await p.getByText(/文件扩展名与内容不符/).first().waitFor();
  };
  await asFile('unexpected.sdf','CCN V2000-001');
  await p.keyboard.press('Escape');await frame();
  assert.equal(await p.evaluate(()=>a.fileName),'mixed');
  await asFile('explicit.sdf','CCN V2000-001');
  await p.getByRole('button',{name:'按 SMILES 读取'}).click();
  await p.waitForFunction(()=>a.fileName==='explicit');
  assert.equal(await p.evaluate(()=>a.doc.atoms.size),3);
  await p.evaluate(text=>{window.importPending=a.importFileData({Name:'wrong.smi',Text:text});},fixtures.normal);
  await p.getByRole('button',{name:'按 MOL / SDF 读取'}).click();await p.evaluate(()=>window.importPending);
  assert.equal(await p.evaluate(()=>a.doc.atoms.size),6);
  assert.equal(await p.evaluate(()=>io.fileFormatChoice('CCO sample\nM  END\n','bad.mol')),null);
  const [smilesFile]=await Promise.all([p.waitForEvent('filechooser'),p.keyboard.press('Control+o')]);
  await smilesFile.setFiles(f('separated.smi',separated));await p.waitForFunction(()=>a.fileName==='separated');
  assert.deepEqual(await p.evaluate(()=>[a.doc.atoms.size,[...a.doc.records.values()].map(r=>r.name),
    [...a.doc.atoms.values()].filter(v=>v.rad===1).length]),[9,['A','B','C'],1]);
  const sample=await p.evaluate(async()=>{
    const {makeMol}=await import('./js/exporter.js');
    const d=new D();io.addMolToDoc(d,io.smilesToMol('C[C@@H](O)C(=O)O'));
    const lines=makeMol(d).split('\n');
    lines[1]='  OpenDraw          3D';
    lines[3]=lines[3].slice(0,12)+'  0'+lines[3].slice(15);
    lines[4]=lines[4].slice(0,20)+'    1.0123'+lines[4].slice(30);
    return lines.join('\n');
  });
  const [sourceFile]=await Promise.all([p.waitForEvent('filechooser'),p.keyboard.press('Control+o')]);
  await sourceFile.setFiles(f('stereo-source.mol',sample));await p.waitForFunction(()=>a.fileName==='stereo-source');
  assert.deepEqual(await p.evaluate(async()=>{
    const {projectionNotices}=await import('./js/projection-review.js');
    a.ui.setChecksDone(a.doc.usedChecks().map(c=>c.id),true);
    const ed=a.editor;ed.setTool({kind:'select'});ed.clearSelection(false);
    ed.sel.atoms.add(2);ed.selectionChanged();a.ui.refresh();
    return [[...a.doc.stereoGroupLabels().values()],projectionNotices(a.doc)];
  }),[['&1'],[]]);await frame();
  for(const mode of ['-1','0']){
    const field=p.locator('#inspector .stereo-type');
    if(!await field.isVisible())await field.evaluate(el=>{el.closest('details').open=true;});
    await field.selectOption(mode);await frame();
    assert.deepEqual(await p.evaluate(()=>[...a.doc.stereoGroupLabels().values()]),mode==='0'?[]:['or1']);
    const downloads=saved;
    await p.evaluate(()=>{window.checkExport=a.exportAs('mol',{selection:false});});
    await p.locator('.dialog .projection-row').filter({hasText:'混合 / 相对立体分组'}).waitFor();
    await p.locator('.dialog').getByRole('button',{name:'取消',exact:true}).click();
    await p.evaluate(()=>window.checkExport);assert.equal(saved,downloads);
  }
  const recovered=await p.evaluate(async doc=>{
    const {recoveryStore:r}=await import('./js/recovery.js');
    const db=await new Promise((ok,no)=>{const z=indexedDB.open('OpenDraw.Recovery',1);
      z.onupgradeneeded=()=>z.result.createObjectStore('copies',{keyPath:'id'});
      z.onsuccess=()=>ok(z.result);z.onerror=()=>no(z.error);});
    const put=row=>new Promise((ok,no)=>{const tx=db.transaction('copies','readwrite');tx.objectStore('copies').put(row);
      tx.oncomplete=()=>ok();tx.onabort=()=>no(tx.error);});
    const meta=id=>({id,session:'s-'+id,t:Date.now(),t0:Date.now(),state:'open'});
    await put({id:'orphan',doc,meta:{id:'orphan'}});await put({id:'lost',meta:meta('lost')});
    const all=await r.list(),orphan=all.find(m=>m.id==='orphan'),lost=all.find(m=>m.id==='lost');
    const intact=await r.put(meta('later'),doc,{previous:null});
    const checks=[orphan.unindexed,await r.readObserved(orphan)===doc,lost.damaged,await r.readObserved(lost)===null,await r.readObserved(intact)===doc];
    await put({id:'lost',meta:meta('lost'),doc});
    await put({id:'orphan',meta:{id:'orphan',t:5},doc});
    checks.push(!await r.change(orphan),!await r.change(lost));
    const revised=(await r.list()).find(m=>m.id==='orphan');checks.push(await r.change(revised));
    db.close();return checks;
  },fixtures.good);
  assert.deepEqual(recovered,Array(8).fill(true));console.log('Library files, native read/reject/save and IndexedDB orphan isolation passed.');
},{secure:true});
